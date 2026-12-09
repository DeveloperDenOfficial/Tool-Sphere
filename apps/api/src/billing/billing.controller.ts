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
    @Body() body: { event_id?: string; event_type?: string },
  ) {
    const rawBody = req.rawBody ? req.rawBody.toString('utf8') : JSON.stringify(body ?? {});
    if (!this.paymentProvider.verifyWebhookSignature(rawBody, signature)) {
      throw new UnauthorizedException('Invalid Paddle webhook signature');
    }

    if (!body?.event_id || !body?.event_type) {
      throw new BadRequestException('Missing event_id or event_type');
    }

    const idempotencyKey = `paddle:${body.event_id}`;
    try {
      await this.prisma.paymentEvent.create({
        data: {
          provider: this.paymentProvider.providerName,
          idempotencyKey,
          eventType: body.event_type,
          payloadJson: body as Prisma.InputJsonValue,
        },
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
