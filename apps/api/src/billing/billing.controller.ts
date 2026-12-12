import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { PaymentProvider } from './payment.provider.js';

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

@Controller('billing/webhooks')
export class BillingController {
  constructor(
    private readonly paymentProvider: PaymentProvider,
    private readonly prisma: PrismaService,
  ) {}

  @Post('paddle')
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
