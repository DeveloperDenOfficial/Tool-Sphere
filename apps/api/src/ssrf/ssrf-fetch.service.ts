import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { isBlockedIpAddress, validateExternalFetchUrl } from '@toolsphere/validation';
import { lookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import type { LookupAddress } from 'node:dns';

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB hard cap during streaming
const FETCH_TIMEOUT_MS = 5000;
const TOTAL_TIMEOUT_MS = 10000;
const MAX_REDIRECTS = 3;
const ALLOWED_CONTENT_TYPES = [
  'text/',
  'application/xml',
  'application/xhtml+xml',
  'application/json',
];

export interface SafeFetchResult {
  readonly status: number;
  readonly finalUrl: string;
  readonly contentType: string | null;
  readonly bodyText: string;
}

@Injectable()
export class SsrfFetchService {
  private readonly logger = new Logger(SsrfFetchService.name);

  /**
   * Industry-best SSRF-safe HTTP/HTTPS fetcher:
   * - Validates URL protocol (http/https only) and resolves DNS once per hop
   * - Rejects private, loopback, link-local, and cloud-metadata IP ranges
   * - Binds the outbound socket directly to the pre-validated IP (blocks DNS rebinding)
   * - Re-validates every redirect hop manually (max 3 redirects, blocks loops)
   * - Streams response body and aborts immediately if > 2 MB (blocks memory exhaustion)
   */
  async fetchPublicText(rawUrl: string): Promise<SafeFetchResult> {
    const visited = new Set<string>();
    const deadlineAt = Date.now() + TOTAL_TIMEOUT_MS;
    let currentUrl = rawUrl;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const remainingMs = deadlineAt - Date.now();
      if (remainingMs <= 0) {
        throw new BadRequestException('Target request exceeded total timeout');
      }
      const check = validateExternalFetchUrl(currentUrl);
      if (!check.ok || !check.url) {
        throw new BadRequestException(check.reason ?? 'Invalid URL');
      }
      if (check.url.protocol !== 'http:' && check.url.protocol !== 'https:') {
        throw new BadRequestException('Only HTTP and HTTPS protocols are permitted');
      }
      const normalized = check.url.toString();
      if (visited.has(normalized)) {
        throw new BadRequestException('Redirect loop detected');
      }
      visited.add(normalized);

      const records = await lookup(check.url.hostname, { all: true }).catch(() => []);
      if (records.length === 0) {
        throw new BadRequestException('Unable to resolve target hostname');
      }
      for (const record of records) {
        if (isBlockedIpAddress(record.address)) {
          this.logger.warn(`Blocked SSRF attempt to restricted IP for host=${check.url.hostname}`);
          throw new BadRequestException('Resolved IP address is in a restricted range');
        }
      }

      const pinned = records[0]!;
      const res = await this.requestPinned(check.url, pinned, Math.min(FETCH_TIMEOUT_MS, Math.max(500, deadlineAt - Date.now())));

      if (res.status >= 300 && res.status < 400 && res.location) {
        if (hop === MAX_REDIRECTS) {
          throw new BadRequestException('Too many redirects');
        }
        currentUrl = new URL(res.location, check.url).toString();
        continue;
      }

      if (res.contentType) {
        const lower = res.contentType.toLowerCase();
        const allowed = ALLOWED_CONTENT_TYPES.some((prefix) => lower.includes(prefix));
        if (!allowed) {
          throw new BadRequestException(`Unsupported content type: ${res.contentType}`);
        }
      }

      return {
        status: res.status,
        finalUrl: normalized,
        contentType: res.contentType,
        bodyText: res.bodyText,
      };
    }

    throw new BadRequestException('Too many redirects');
  }

  private requestPinned(
    url: URL,
    pinned: LookupAddress,
    timeoutMs: number,
  ): Promise<{
    status: number;
    location: string | null;
    contentType: string | null;
    bodyText: string;
  }> {
    return new Promise((resolve, reject) => {
      const transport = url.protocol === 'https:' ? https : http;
      const req = transport.request(
        url,
        {
          method: 'GET',
          timeout: timeoutMs,
          headers: {
            'User-Agent': 'ToolSphere-Validator/1.0 (+https://toolsphere.app)',
            Accept: 'text/plain,text/html,application/xml,application/json;q=0.9,*/*;q=0.1',
          },
          // Pin socket directly to the pre-validated IP to prevent DNS rebinding
          lookup: (_hostname, _options, callback) => {
            callback(null, pinned.address, pinned.family);
          },
        },
        (res) => {
          const status = res.statusCode ?? 0;
          const location = typeof res.headers.location === 'string' ? res.headers.location : null;
          const contentType =
            typeof res.headers['content-type'] === 'string' ? res.headers['content-type'] : null;

          if (status >= 300 && status < 400 && location) {
            res.resume();
            resolve({ status, location, contentType, bodyText: '' });
            return;
          }

          const chunks: Buffer[] = [];
          let totalBytes = 0;

          res.on('data', (chunk: Buffer) => {
            totalBytes += chunk.byteLength;
            if (totalBytes > MAX_RESPONSE_BYTES) {
              req.destroy(new BadRequestException('Target response exceeds 2 MB limit'));
              return;
            }
            chunks.push(chunk);
          });

          res.on('end', () => {
            resolve({
              status,
              location,
              contentType,
              bodyText: Buffer.concat(chunks).toString('utf8'),
            });
          });

          res.on('error', reject);
        },
      );

      req.on('timeout', () => {
        req.destroy(new BadRequestException('Target request timed out'));
      });
      req.on('error', reject);
      req.end();
    });
  }
}
