import { Module } from '@nestjs/common';
import { BillingController } from './billing.controller.js';
import { PaddlePaymentProvider } from './paddle-payment.provider.js';
import { PaymentProvider } from './payment.provider.js';

@Module({
  controllers: [BillingController],
  providers: [{ provide: PaymentProvider, useClass: PaddlePaymentProvider }],
  exports: [PaymentProvider],
})
export class BillingModule {}
