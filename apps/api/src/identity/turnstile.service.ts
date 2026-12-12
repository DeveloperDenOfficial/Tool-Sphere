import { Injectable, Logger, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { SystemSettingsService } from '../admin/system-settings.service.js';

@Injectable()
export class TurnstileService {
  private readonly logger = new Logger(TurnstileService.name);
  private warnedMissing = false;

  constructor(private readonly settings: SystemSettingsService) {}

  async verify(token?: string, remoteIp?: string): Promise<void> {
    const secret = await this.settings.getDecryptedSecret('TURNSTILE_SECRET_KEY');
    const enforced = process.env.TURNSTILE_ENFORCE === 'true';

    if (!secret) {
      if (enforced) {
        throw new ServiceUnavailableException(
          'Bot verification is enforced (TURNSTILE_ENFORCE=true) but TURNSTILE_SECRET_KEY is not configured.',
        );
      }
      if (!this.warnedMissing) {
        this.warnedMissing = true;
        this.logger.warn(
          'TURNSTILE_SECRET_KEY is not set; bot verification is disabled. Set TURNSTILE_SECRET_KEY and NEXT_PUBLIC_TURNSTILE_SITE_KEY to enable Cloudflare Turnstile.',
        );
      }
      return;
    }

    if (!token || token.trim().length === 0) {
      throw new UnauthorizedException('Please complete the bot verification challenge.');
    }

    const body = new URLSearchParams({ secret, response: token.trim() });
    if (remoteIp) body.set('remoteip', remoteIp);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: AbortSignal.timeout(5000),
    }).catch(() => null);

    if (!res || !res.ok) {
      throw new ServiceUnavailableException('Bot verification service is temporarily unavailable.');
    }

    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      throw new UnauthorizedException('Bot verification failed. Please try again.');
    }
  }
}
