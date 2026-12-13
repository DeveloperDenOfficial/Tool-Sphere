import { Injectable, Logger, Optional } from '@nestjs/common';
import { Resend } from 'resend';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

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

  constructor(
    @Optional() private readonly settings?: SystemSettingsService,
    @Optional() private readonly prisma?: PrismaService,
  ) {
    super();
  }

  private async recordDeliveryLog(entry: {
    provider: string;
    toEmail: string;
    subject: string;
    status: 'SENT' | 'SKIPPED' | 'FAILED';
    messageId?: string | null;
    error?: string | null;
  }): Promise<void> {
    if (!this.prisma?.emailDeliveryLog) return;
    try {
      await this.prisma.emailDeliveryLog.create({
        data: {
          provider: entry.provider.slice(0, 32),
          toEmail: entry.toEmail.slice(0, 254),
          subject: entry.subject.slice(0, 255),
          status: entry.status,
          messageId: entry.messageId ? entry.messageId.slice(0, 160) : null,
          error: entry.error ? entry.error.slice(0, 1000) : null,
        },
      });
    } catch (logErr) {
      this.logger.warn(
        `Failed to record email delivery log: ${logErr instanceof Error ? logErr.message : String(logErr)}`,
      );
    }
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
        const msg = 'RESEND_API_KEY is not configured';
        await this.recordDeliveryLog({
          provider: 'RESEND',
          toEmail: input.to,
          subject: input.subject,
          status: 'FAILED',
          error: msg,
        });
        throw new Error(msg);
      }
      const messageId = `dev-${Date.now()}`;
      this.logger.warn(`Dev email skipped (no RESEND_API_KEY): to=${input.to} subject=${input.subject}`);
      await this.recordDeliveryLog({
        provider: 'RESEND',
        toEmail: input.to,
        subject: input.subject,
        status: 'SKIPPED',
        messageId,
        error: 'No RESEND_API_KEY configured (development mode)',
      });
      return { messageId };
    }

    try {
      const client = new Resend(apiKey);
      const result = await client.emails.send({
        from: fromAddress,
        to: input.to,
        subject: input.subject,
        html: input.html,
        ...(input.text ? { text: input.text } : {}),
      });

      if (result.error) {
        const msg = `Resend delivery failed: ${result.error.message}`;
        await this.recordDeliveryLog({
          provider: 'RESEND',
          toEmail: input.to,
          subject: input.subject,
          status: 'FAILED',
          error: msg,
        });
        throw new Error(msg);
      }

      const messageId = result.data?.id ?? 'unknown';
      await this.recordDeliveryLog({
        provider: 'RESEND',
        toEmail: input.to,
        subject: input.subject,
        status: 'SENT',
        messageId,
      });
      return { messageId };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.startsWith('Resend delivery failed:')) {
        await this.recordDeliveryLog({
          provider: 'RESEND',
          toEmail: input.to,
          subject: input.subject,
          status: 'FAILED',
          error: msg,
        });
      }
      throw err;
    }
  }
}
