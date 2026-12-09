import { BadRequestException, Injectable } from '@nestjs/common';
import { isBlockedIpAddress, validateExternalFetchUrl } from '@toolsphere/validation';
import { lookup } from 'node:dns/promises';

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB
const FETCH_TIMEOUT_MS = 5000;

export interface SafeFetchResult {
  readonly status: number;
  readonly finalUrl: string;
  readonly contentType: string | null;
  readonly bodyText: string;
}

@Injectable()
export class SsrfFetchService {
  /**
   * Resolves DNS prior to connection, blocks private/reserved IPs,
   * disables automatic redirects, and caps response size and timeout.
   */
  async fetchPublicText(rawUrl: string): Promise<SafeFetchResult> {
    const check = validateExternalFetchUrl(rawUrl);
    if (!check.ok || !check.url) {
      throw new BadRequestException(check.reason ?? 'Invalid URL');
    }

    const records = await lookup(check.url.hostname, { all: true }).catch(() => []);
    if (records.length === 0) {
      throw new BadRequestException('Unable to resolve target hostname');
    }

    for (const record of records) {
      if (isBlockedIpAddress(record.address)) {
        throw new BadRequestException('Resolved IP address is in a restricted range');
      }
    }

    const response = await fetch(check.url.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': 'ToolSphere-Validator/1.0 (+https://toolsphere.app)',
      },
    });

    const buf = Buffer.from(await response.arrayBuffer());
    if (buf.byteLength > MAX_RESPONSE_BYTES) {
      throw new BadRequestException('Target response exceeds 2 MB limit');
    }

    return {
      status: response.status,
      finalUrl: check.url.toString(),
      contentType: response.headers.get('content-type'),
      bodyText: buf.toString('utf8'),
    };
  }
}
