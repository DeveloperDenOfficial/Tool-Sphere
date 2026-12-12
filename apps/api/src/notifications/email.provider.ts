import { Injectable, Logger, Optional } from '@nestjs/common';
import { Resend } from 'resend';
import { SystemSettingsService } from '../admin/system-settings.service.js';

export interface SendEmailInput {
  readonly to: string;
  readonly subject: string;
  readonly html: string;
  readonly text?: string;
}

export abstract class EmailProvider {
  abstract send(input: SendEmailInput): Promise<{ readonly messageId: string }>;
}

@Injectable()
export class ResendEmailProvider extends EmailProvider {
  private readonly logger = new Logger(ResendEmailProvider.name);

  constructor(@Optional() private readonly settings?: SystemSettingsService) {
    super();
  }

  async send(input: SendEmailInput): Promise<{ readonly messageId: string }> {
    const apiKey =
      (await this.settings?.getDecryptedSecret('RESEND_API_KEY')) ??
      process.env.RESEND_API_KEY?.trim() ??
      null;
    const cfg = this.settings ? await this.settings.getEmailConfig() : null;
    const fromAddress = cfg
      ? `${cfg.fromName} <${cfg.fromEmail}>`
      : process.env.EMAIL_FROM ?? 'Tool Sphere <no-reply@toolsphere.app>';

    if (!apiKey) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('RESEND_API_KEY is not configured');
      }
      this.logger.warn(`Dev email skipped (no RESEND_API_KEY): to=${input.to} subject=${input.subject}`);
      return { messageId: `dev-${Date.now()}` };
    }

    const client = new Resend(apiKey);
    const result = await client.emails.send({
      from: fromAddress,
      to: input.to,
      subject: input.subject,
      html: input.html,
      ...(input.text ? { text: input.text } : {}),
    });

    if (result.error) {
      throw new Error(`Resend delivery failed: ${result.error.message}`);
    }

    return { messageId: result.data?.id ?? 'unknown' };
  }
}
