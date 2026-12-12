import { Controller, Get, Header, Query } from '@nestjs/common';
import { SeoService } from './seo.service.js';

@Controller('seo')
export class SeoPublicController {
  constructor(private readonly seo: SeoService) {}

  @Get('redirects')
  getRedirects() {
    return this.seo.getPublicRedirects();
  }

  @Get('metadata')
  getMetadata(@Query('path') path?: string) {
    return this.seo.getPublicMetadata(path);
  }

  @Get('sitemap-data')
  getSitemapData() {
    return this.seo.getPublicSitemapData();
  }

  @Get('robots-txt')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  getRobotsTxt() {
    return this.seo.getPublicRobotsTxt();
  }

  @Get('llms-txt')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  getLlmsTxt() {
    return this.seo.getPublicLlmsTxt();
  }

  @Get('indexnow-key')
  async getIndexNowKey() {
    const key = await this.seo.getPublicIndexNowKey();
    return { configured: Boolean(key), key };
  }
}
