import { Module } from '@nestjs/common';
import { SsrfFetchService } from './ssrf-fetch.service.js';
import { SsrfController } from './ssrf.controller.js';

@Module({
  controllers: [SsrfController],
  providers: [SsrfFetchService],
  exports: [SsrfFetchService],
})
export class SsrfModule {}
