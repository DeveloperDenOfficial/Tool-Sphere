import { Injectable } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { PaymentProvider } from './payment.provider.js';

const MAX_DRIFT_SECONDS = 300; // 5 minutes

@Injectable()
export class PaddlePaymentProvider extends PaymentProvider {
  readonly providerName = 'paddle';

  constructor(private readonly settings?: SystemSettingsService) {
    super();
  }

  async verifyWebhookSignature(rawBody: string, signatureHeader: string | undefined): Promise<boolean> {
    const secret =
      (await this.settings?.getDecryptedSecret('PADDLE_WEBHOOK_SECRET')) ??
      process.env.PADDLE_WEBHOOK_SECRET;
    if (!secret || !signatureHeader) {
      return false;
    }

    const parts = Object.fromEntries(
      signatureHeader.split(';').map((pair) => {
        const [k, v] = pair.split('=');
        return [k?.trim(), v?.trim()];
      }),
    ) as { ts?: string; h1?: string };

    if (!parts.ts || !parts.h1) {
      return false;
    }

    const tsNum = Number(parts.ts);
    if (!Number.isFinite(tsNum)) {
      return false;
    }

    const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - tsNum);
    if (ageSeconds > MAX_DRIFT_SECONDS) {
      return false;
    }

    const signedPayload = `${parts.ts}:${rawBody}`;
    const expectedHmac = createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex');

    const a = Buffer.from(parts.h1, 'utf8');
    const b = Buffer.from(expectedHmac, 'utf8');
    if (a.length !== b.length) {
      return false;
    }

    return timingSafeEqual(a, b);
  }
}
