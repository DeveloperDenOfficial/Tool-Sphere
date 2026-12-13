import { Body, Controller, Get, HttpCode, HttpStatus, NotFoundException, Param, Post, Query } from '@nestjs/common';
import type { ExecutionMethod } from '@toolsphere/types';
import { z } from 'zod';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ToolRegistryService } from './tool-registry.service.js';

const ClientErrorSchema = z.object({
  message: z.string().trim().min(2).max(500),
  source: z.string().trim().max(120).optional(),
  path: z.string().trim().max(240).optional(),
});

@Controller('registry')
export class ToolRegistryController {
  constructor(
    private readonly registry: ToolRegistryService,
    private readonly settings: SystemSettingsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('runtime')
  async runtime() {
    const now = new Date();
    const [variables, seo, legacyBranding, siteBranding, legacyLanguages, activePacks, announcements, redirects] = await Promise.all([
      this.settings.getVariables(),
      this.settings.getSeoConfig(),
      this.settings.getBrandingConfig(),
      this.prisma.cmsSiteBranding?.findUnique?.({ where: { id: 1 } }).catch(() => null) ?? Promise.resolve(null),
      this.settings.getLanguagesConfig(),
      this.prisma.languagePack
        ?.findMany?.({
          where: { isEnabled: true },
          orderBy: [{ isDefault: 'desc' }, { code: 'asc' }],
          select: { code: true, name: true, nativeName: true, direction: true, isDefault: true },
        })
        .catch(() => []) ?? Promise.resolve([]),
      this.prisma.announcement.findMany({
        where: {
          isActive: true,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        take: 5,
        select: {
          id: true,
          text: true,
          linkUrl: true,
          linkLabel: true,
          type: true,
          targetAudience: true,
          isDismissible: true,
        },
      }),
      this.prisma.redirect.findMany({
        where: { isActive: true },
        select: { fromPath: true, toPath: true, statusCode: true },
      }),
    ]);

    const languages =
      Array.isArray(activePacks) && activePacks.length > 0
        ? {
            defaultLocale: (activePacks.find((p) => p.isDefault) ?? activePacks[0])!.code,
            enabledLocales: activePacks.map((p) => p.code),
            allowUserSwitch: legacyLanguages.allowUserSwitch,
            packs: activePacks,
          }
        : legacyLanguages;

    const sections =
      siteBranding?.homepageSectionsJson && typeof siteBranding.homepageSectionsJson === 'object'
        ? (siteBranding.homepageSectionsJson as Record<string, unknown>)
        : {};
    const branding = siteBranding
      ? {
          ...legacyBranding,
          brandName: siteBranding.siteName || legacyBranding.brandName,
          tagline: siteBranding.siteTagline || legacyBranding.tagline,
          logoUrl: siteBranding.logoLightUrl || siteBranding.logoDarkUrl || legacyBranding.logoUrl || '',
          logoLightUrl: siteBranding.logoLightUrl || '',
          logoDarkUrl: siteBranding.logoDarkUrl || '',
          faviconUrl: siteBranding.faviconUrl || legacyBranding.faviconUrl || '',
          accentHex: siteBranding.primaryColorHex || legacyBranding.accentHex,
          headerLogoHeightPx:
            typeof sections.headerLogoHeightPx === 'number' && sections.headerLogoHeightPx >= 16 && sections.headerLogoHeightPx <= 80
              ? sections.headerLogoHeightPx
              : 32,
          hideBrandTextWhenLogoActive: Boolean(sections.hideBrandTextWhenLogoActive),
        }
      : legacyBranding;

    return { variables, seo, branding, languages, announcements, redirects };
  }

  @Post('client-error')
  @HttpCode(HttpStatus.ACCEPTED)
  async reportClientError(@Body() body: unknown) {
    const parsed = ClientErrorSchema.safeParse(body);
    if (!parsed.success) return { accepted: false };
    await this.prisma.monitoringIncident.create({
      data: {
        severity: 'WARNING',
        source: parsed.data.source || 'web-client',
        title: parsed.data.message.slice(0, 160),
        details: parsed.data.path ? `Path: ${parsed.data.path}` : null,
        status: 'OPEN',
      },
    });
    return { accepted: true };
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
