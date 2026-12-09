import { Module } from '@nestjs/common';
import { SsrfFetchService } from './ssrf-fetch.service.js';

@Module({
  providers: [SsrfFetchService],
  exports: [SsrfFetchService],
})
export class SsrfModule {}
