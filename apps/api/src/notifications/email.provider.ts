import { Injectable, Logger } from '@nestjs/common';
import { Resend } from 'resend';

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
  private readonly client: Resend | null;
  private readonly fromAddress: string;

  constructor() {
    super();
    const apiKey = process.env.RESEND_API_KEY;
    this.client = apiKey ? new Resend(apiKey) : null;
    this.fromAddress = process.env.EMAIL_FROM ?? 'Tool Sphere <no-reply@toolsphere.app>';
  }

  async send(input: SendEmailInput): Promise<{ readonly messageId: string }> {
    if (!this.client) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('RESEND_API_KEY is not configured');
      }
      this.logger.warn(`Dev email skipped (no RESEND_API_KEY): to=${input.to} subject=${input.subject}`);
      return { messageId: `dev-${Date.now()}` };
    }

    const result = await this.client.emails.send({
      from: this.fromAddress,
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
