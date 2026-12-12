import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import type { ExecutionMethod } from '@toolsphere/types';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ToolRegistryService } from './tool-registry.service.js';

@Controller('registry')
export class ToolRegistryController {
  constructor(
    private readonly registry: ToolRegistryService,
    private readonly settings: SystemSettingsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('runtime')
  async runtime() {
    const [variables, seo, branding, redirects] = await Promise.all([
      this.settings.getVariables(),
      this.settings.getSeoConfig(),
      this.settings.getBrandingConfig(),
      this.prisma.redirect.findMany({
        where: { isActive: true },
        select: { fromPath: true, toPath: true, statusCode: true },
      }),
    ]);
    return { variables, seo, branding, redirects };
  }

  @Get('cms/:slug')
  async cmsPage(@Param('slug') slug: string) {
    if (slug.startsWith('__')) {
      throw new NotFoundException('Page not found');
    }
    const page = await this.prisma.cmsPage.findFirst({
      where: { slug, status: 'PUBLISHED' },
      select: { slug: true, title: true, bodyMd: true, updatedAt: true },
    });
    if (!page) {
      throw new NotFoundException('CMS page not found');
    }
    return { page };
  }

  @Get('categories')
  async categories() {
    const categories = await this.registry.listPublicCategories();
    return { categories };
  }

  @Get('plans')
  async plans() {
    const [plans, liveToolCount] = await Promise.all([
      this.prisma.plan.findMany({
        where: { isActive: true },
        orderBy: { monthlyPriceMinor: 'asc' },
        select: {
          code: true,
          tier: true,
          name: true,
          monthlyPriceMinor: true,
          annualPriceMinor: true,
          currency: true,
          limitsJson: true,
        },
      }),
      this.prisma.tool.count({ where: { status: 'LIVE' } }),
    ]);
    return { plans, liveToolCount };
  }

  @Get('tools')
  async tools(
    @Query('q') q?: string,
    @Query('category') categorySlug?: string,
    @Query('executionMethod') executionMethod?: ExecutionMethod,
  ) {
    const tools = await this.registry.searchTools({
      ...(q ? { q } : {}),
      ...(categorySlug ? { categorySlug } : {}),
      ...(executionMethod ? { executionMethod } : {}),
    });
    return { tools };
  }

  @Get('tools/:slug')
  async toolBySlug(@Param('slug') slug: string) {
    const tool = await this.registry.getToolBySlug(slug);
    return { tool };
  }
}
