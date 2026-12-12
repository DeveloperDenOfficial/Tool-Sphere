import { Global, Module } from '@nestjs/common';
import { PgBossQueueProvider } from './pg-boss-queue.provider.js';
import { QueueProvider } from './queue.provider.js';

@Global()
@Module({
  providers: [{ provide: QueueProvider, useClass: PgBossQueueProvider }],
  exports: [QueueProvider],
})
export class QueueModule {}
