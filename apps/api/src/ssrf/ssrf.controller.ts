import { BadRequestException, Body, Controller, HttpCode, HttpStatus, Optional, Post } from '@nestjs/common';
import { z } from 'zod';
import { ToolRegistryService } from '../tool-registry/tool-registry.service.js';
import { SsrfFetchService } from './ssrf-fetch.service.js';

const FetchSeoUrlSchema = z.object({
  url: z.string().url().max(2048),
  toolSlug: z.string().min(2).max(120).optional(),
});

@Controller('tools/seo')
export class SsrfController {
  constructor(
    private readonly ssrf: SsrfFetchService,
    @Optional() private readonly toolRegistry?: ToolRegistryService,
  ) {}

  @Post('fetch-url')
  @HttpCode(HttpStatus.OK)
  async fetchUrl(@Body() body: unknown) {
    const parsed = FetchSeoUrlSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    if (this.toolRegistry) {
      await this.toolRegistry.assertCategoryOrToolLive({
        toolSlug: parsed.data.toolSlug,
        categorySlug: 'seo',
      });
    }
    return this.ssrf.fetchPublicText(parsed.data.url);
  }
}
