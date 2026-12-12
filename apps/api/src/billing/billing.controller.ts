import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Optional,
  Post,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { z } from 'zod';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { AuthGuard, type AuthenticatedRequest } from '../identity/auth.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PaymentProvider } from './payment.provider.js';

const CheckoutSchema = z.object({
  interval: z.enum(['monthly', 'annual']).default('monthly'),
});

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

interface PaddleWebhookBody {
  event_id?: string;
  event_type?: string;
  data?: {
    id?: string;
    status?: string;
    custom_data?: {
      workspaceId?: string;
    };
    current_billing_period?: {
      starts_at?: string;
      ends_at?: string;
    };
    scheduled_change?: {
      action?: string;
    } | null;
  };
}

@Controller('billing')
export class BillingController {
  constructor(
    private readonly paymentProvider: PaymentProvider,
    private readonly prisma: PrismaService,
    @Optional() private readonly settings?: SystemSettingsService,
  ) {}

  @Post('checkout')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  async createCheckout(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = CheckoutSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const apiKey =
      (await this.settings?.getDecryptedSecret('PADDLE_API_KEY')) ??
      process.env.PADDLE_API_KEY?.trim() ??
      null;
    const priceId =
      parsed.data.interval === 'annual'
        ? process.env.PADDLE_PRO_ANNUAL_PRICE_ID?.trim()
        : process.env.PADDLE_PRO_MONTHLY_PRICE_ID?.trim();

    if (!apiKey || !priceId) {
      throw new ServiceUnavailableException(
        'Paddle checkout is not configured yet. Set PADDLE_API_KEY in Admin Vault and price IDs in environment.',
      );
    }

    const res = await fetch('https://api.paddle.com/transactions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [{ price_id: priceId, quantity: 1 }],
        custom_data: { workspaceId: req.principal!.personalWorkspaceId },
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      throw new ServiceUnavailableException(`Paddle checkout request failed (${res.status}).`);
    }
    const json = (await res.json()) as { data?: { id?: string; checkout?: { url?: string } } };
    const checkoutUrl = json.data?.checkout?.url;
    if (!checkoutUrl) {
      throw new ServiceUnavailableException('Paddle did not return a checkout URL.');
    }
    return { checkoutUrl, transactionId: json.data?.id ?? null };
  }

  @Post('webhooks/paddle')
  @HttpCode(HttpStatus.OK)
  async handlePaddleWebhook(
    @Headers('paddle-signature') signature: string | undefined,
    @Req() req: RawBodyRequest,
    @Body() body: PaddleWebhookBody,
  ) {
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(body ?? {});
    const valid = await this.paymentProvider.verifyWebhookSignature(rawBody, signature);
    if (!valid) {
      throw new UnauthorizedException('Invalid Paddle webhook signature');
    }

    if (!body?.event_id || !body?.event_type) {
      throw new BadRequestException('Missing event_id or event_type');
    }

    const idempotencyKey = `paddle:${body.event_id}`;
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.paymentEvent.create({
          data: {
            provider: this.paymentProvider.providerName,
            idempotencyKey,
            eventType: body.event_type!,
            payloadJson: body as Prisma.InputJsonValue,
          },
        });

        const subId = body.data?.id;
        const workspaceId = body.data?.custom_data?.workspaceId;
        if (!subId || !body.event_type?.startsWith('subscription.')) return;

        const mappedStatus =
          body.event_type === 'subscription.canceled' || body.data?.status === 'canceled'
            ? 'CANCELED'
            : body.event_type === 'subscription.past_due' || body.data?.status === 'past_due'
              ? 'PAST_DUE'
              : body.data?.status === 'trialing'
                ? 'TRIALING'
                : 'ACTIVE';

        const periodStart = body.data?.current_billing_period?.starts_at
          ? new Date(body.data.current_billing_period.starts_at)
          : new Date();
        const periodEnd = body.data?.current_billing_period?.ends_at
          ? new Date(body.data.current_billing_period.ends_at)
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        const cancelAtPeriodEnd = body.data?.scheduled_change?.action === 'cancel';

        const existing = await tx.subscription.findUnique({ where: { providerSubId: subId } });
        if (existing) {
          await tx.subscription.update({
            where: { providerSubId: subId },
            data: {
              status: mappedStatus,
              currentPeriodStart: periodStart,
              currentPeriodEnd: periodEnd,
              cancelAtPeriodEnd,
            },
          });
        } else if (workspaceId) {
          const proPlan = await tx.plan.findFirst({ where: { tier: 'PRO', isActive: true } });
          if (proPlan) {
            await tx.subscription.create({
              data: {
                workspaceId,
                planId: proPlan.id,
                provider: this.paymentProvider.providerName,
                providerSubId: subId,
                status: mappedStatus,
                currentPeriodStart: periodStart,
                currentPeriodEnd: periodEnd,
                cancelAtPeriodEnd,
              },
            });
          }
        }
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return { received: true, duplicate: true };
      }
      throw err;
    }

    return { received: true, duplicate: false };
  }
}
