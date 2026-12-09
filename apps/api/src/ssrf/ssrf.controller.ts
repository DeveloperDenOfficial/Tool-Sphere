import { BadRequestException, Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { z } from 'zod';
import { SsrfFetchService } from './ssrf-fetch.service.js';

const FetchSeoUrlSchema = z.object({
  url: z.string().url().max(2048),
});

@Controller('tools/seo')
export class SsrfController {
  constructor(private readonly ssrf: SsrfFetchService) {}

  @Post('fetch-url')
  @HttpCode(HttpStatus.OK)
  async fetchUrl(@Body() body: unknown) {
    const parsed = FetchSeoUrlSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    return this.ssrf.fetchPublicText(parsed.data.url);
  }
}
