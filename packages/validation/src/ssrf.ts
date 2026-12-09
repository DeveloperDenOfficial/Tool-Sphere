/**
 * Validates whether a resolved IPv4 or IPv6 address is safe for outbound fetching.
 * Rejects loopback, private, link-local, CGNAT, multicast, and reserved ranges.
 */
export function isBlockedIpAddress(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();

  // Handle IPv4-mapped IPv6 addresses (e.g., ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (normalized.startsWith('::ffff:')) {
    const mapped = normalized.slice(7);
    if (mapped.includes('.')) {
      return isBlockedIpv4(mapped);
    }
    const hexParts = mapped.split(':');
    if (hexParts.length === 2) {
      const high = Number.parseInt(hexParts[0] ?? '', 16);
      const low = Number.parseInt(hexParts[1] ?? '', 16);
      if (!Number.isNaN(high) && !Number.isNaN(low)) {
        const ipv4 = `${(high >> 8) & 0xff}.${high & 0xff}.${(low >> 8) & 0xff}.${low & 0xff}`;
        return isBlockedIpv4(ipv4);
      }
    }
    return true;
  }

  if (normalized.includes(':')) {
    return isBlockedIpv6(normalized);
  }

  return isBlockedIpv4(normalized);
}

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.');
  if (parts.length !== 4) return true;

  const octets = parts.map((p) => {
    if (!/^\d+$/.test(p)) return -1;
    const n = Number(p);
    return n >= 0 && n <= 255 ? n : -1;
  });
  if (octets.some((o) => o === -1)) return true;

  const [a, b] = octets as [number, number, number, number];

  if (a === 0) return true; // 0.0.0.0/8 ("this" network)
  if (a === 10) return true; // 10.0.0.0/8 (RFC 1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC 1918)
  if (a === 192 && b === 0 && octets[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && octets[2] === 2) return true; // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC 1918)
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 (benchmarking)
  if (a === 198 && b === 51 && octets[2] === 100) return true; // 198.51.100.0/24
  if (a === 203 && b === 0 && octets[2] === 113) return true; // 203.0.113.0/24
  if (a >= 224) return true; // 224.0.0.0/4 multicast & 240.0.0.0/4 reserved

  return false;
}

function isBlockedIpv6(ip: string): boolean {
  const clean = ip.split('%')[0] ?? ip;
  if (clean === '::' || clean === '::1') return true; // Unspecified & loopback
  if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // fc00::/7 unique local
  if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
    return true; // fe80::/10 link-local
  }
  if (clean.startsWith('ff')) return true; // ff00::/8 multicast
  return false;
}

export interface SafeUrlResult {
  readonly ok: boolean;
  readonly url?: URL;
  readonly reason?: string;
}

/**
 * Validates that a user-supplied URL uses http/https, has no embedded credentials,
 * and targets a non-literal-private hostname before DNS resolution.
 */
export function validateExternalFetchUrl(rawUrl: string): SafeUrlResult {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, reason: 'Invalid URL syntax.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Only http and https protocols are permitted.' };
  }

  if (parsed.username !== '' || parsed.password !== '') {
    return { ok: false, reason: 'Credentials in URLs are not permitted.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return { ok: false, reason: 'Local or internal hostnames are not permitted.' };
  }

  // Reject literal IP hostnames if they fall in blocked ranges
  const unbracketed = host.startsWith('[') && host.endsWith(']') ? host.slice(1, -1) : host;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(unbracketed) || unbracketed.includes(':')) {
    if (isBlockedIpAddress(unbracketed)) {
      return { ok: false, reason: 'Target IP address is in a restricted range.' };
    }
  }

  return { ok: true, url: parsed };
}
