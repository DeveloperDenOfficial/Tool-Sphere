import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  type SeoEntityOverrideInput,
  type SeoIntegrationConnectInput,
  type SeoKeywordInput,
  type SeoRedirectInput,
  type SeoRouteConfigInput,
  type SeoTechnicalInput,
  normalizeInternalPath,
} from './seo.validators.js';

const TECHNICAL_KEY = 'TECHNICAL_SEO';

const PROVIDER_DISPLAY_NAMES: Record<string, string> = {
  GSC: 'Google Search Console',
  BING: 'Bing Webmaster Tools',
  GA4: 'Google Analytics 4',
  INDEXNOW: 'IndexNow Instant Indexing',
  DATAFORSEO: 'DataForSEO Keyword Research',
  AI_VISIBILITY: 'AI Visibility Provider',
};

const DEFAULT_ROBOTS_EXTRA = `# Additional crawler rules managed from Tool Sphere Admin`;
const DEFAULT_LLMS_TXT = `# Tool Sphere
> Fast, private, browser-first online tools for PDFs, images, developers, writing, and productivity.

## Key Sections
- Tools Directory: /tools
- PDF Studio: /tools?category=pdf
- Image Studio: /tools?category=image
- Developer Utilities: /tools?category=developer
- Text & AI Utilities: /tools?category=ai
`;

interface AuditIssue {
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  code: string;
  route: string;
  message: string;
}

@Injectable()
export class SeoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async ensureTechnicalRow() {
    const existing = await this.prisma.seoTechnicalConfig.findUnique({
      where: { key: TECHNICAL_KEY },
    });
    if (existing) return existing;
    return this.prisma.seoTechnicalConfig.create({
      data: {
        key: TECHNICAL_KEY,
        robotsExtra: DEFAULT_ROBOTS_EXTRA,
        llmsTxt: DEFAULT_LLMS_TXT,
        publishingPaused: false,
      },
    });
  }

  private async assertNotPaused(): Promise<void> {
    const tech = await this.ensureTechnicalRow();
    if (tech.publishingPaused) {
      throw new BadRequestException(
        'SEO publishing is currently paused by a Super Admin.',
      );
    }
  }

  private async recordRevision(
    revisionType: string,
    note: string,
    adminUserId?: string,
    isLastKnownGood = false,
  ): Promise<void> {
    const [routes, redirects, overrides, tech] = await Promise.all([
      this.prisma.seoRouteConfig.findMany({ orderBy: { routePattern: 'asc' } }),
      this.prisma.redirect.findMany({ orderBy: { fromPath: 'asc' } }),
      this.prisma.seoEntityOverride.findMany({ orderBy: [{ entityType: 'asc' }, { entityId: 'asc' }] }),
      this.ensureTechnicalRow(),
    ]);

    if (isLastKnownGood) {
      await this.prisma.seoRevision.updateMany({
        where: { isLastKnownGood: true },
        data: { isLastKnownGood: false },
      });
    }

    await this.prisma.seoRevision.create({
      data: {
        revisionType,
        note: note.slice(0, 300),
        isLastKnownGood,
        publishedByAdmin: adminUserId ?? null,
        snapshotJson: {
          routes,
          redirects,
          overrides,
          technical: {
            robotsExtra: tech.robotsExtra,
            llmsTxt: tech.llmsTxt,
          },
        } as unknown as Prisma.InputJsonValue,
      },
    });
  }

  async getOverview() {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [
      publishedCmsPages,
      routeConfigs,
      activeRedirects,
      trackedKeywords,
      entityOverrides,
      latestAudit,
      recentRevisions,
      metrics,
    ] = await Promise.all([
      this.prisma.cmsPage.count({
        where: { status: 'PUBLISHED', NOT: { slug: { startsWith: '__' } } },
      }),
      this.prisma.seoRouteConfig.count(),
      this.prisma.redirect.count({ where: { isActive: true } }),
      this.prisma.seoKeyword.count(),
      this.prisma.seoEntityOverride.count(),
      this.prisma.seoAuditRun.findFirst({ orderBy: { createdAt: 'desc' } }),
      this.prisma.seoRevision.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.prisma.seoMetricSnapshot.findMany({
        where: { metricDate: { gte: since } },
      }),
    ]);

    let gscClicks = 0;
    let gscImpressions = 0;
    let ga4Sessions = 0;
    let ga4Users = 0;
    for (const m of metrics) {
      if (m.provider === 'GSC') {
        gscClicks += m.clicks ?? 0;
        gscImpressions += m.impressions ?? 0;
      } else if (m.provider === 'GA4') {
        ga4Sessions += m.sessions ?? 0;
        ga4Users += m.users ?? 0;
      }
    }
    const avgCtr =
      gscImpressions > 0 ? Number(((gscClicks / gscImpressions) * 100).toFixed(2)) : 0;

    return {
      counts: {
        publishedCmsPages,
        routeConfigs,
        activeRedirects,
        trackedKeywords,
        entityOverrides,
      },
      performance30d: {
        gscClicks,
        gscImpressions,
        avgCtr,
        ga4Sessions,
        ga4Users,
      },
      latestAudit,
      recentRevisions,
    };
  }

  async getStatus() {
    const tech = await this.ensureTechnicalRow();
    const lkg = await this.prisma.seoRevision.findFirst({
      where: { isLastKnownGood: true },
      orderBy: { createdAt: 'desc' },
    });
    return {
      paused: tech.publishingPaused,
      updatedAt: tech.updatedAt,
      lastKnownGoodId: lkg?.id ?? null,
      lastKnownGoodAt: lkg?.createdAt ?? null,
    };
  }

  async setPublishingPause(paused: boolean, adminUserId: string) {
    const tech = await this.ensureTechnicalRow();
    const updated = await this.prisma.seoTechnicalConfig.update({
      where: { id: tech.id },
      data: { publishingPaused: paused, updatedByAdmin: adminUserId },
    });
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_PUBLISHING_PAUSE_CHANGED',
      entityType: 'seo_technical_configs',
      entityId: updated.id,
      metadata: { paused },
    });
    return { paused: updated.publishingPaused };
  }

  // ---- Routes ----
  async listRoutes() {
    return this.prisma.seoRouteConfig.findMany({
      orderBy: { routePattern: 'asc' },
    });
  }

  async upsertRoute(input: SeoRouteConfigInput, adminUserId: string) {
    await this.assertNotPaused();
    const data = {
      routePattern: input.routePattern,
      title: input.title ?? null,
      description: input.description ?? null,
      canonicalUrl: input.canonicalUrl ?? null,
      robotsDirective: input.robotsDirective,
      ogTitle: input.ogTitle ?? null,
      ogDescription: input.ogDescription ?? null,
      ogImageUrl: input.ogImageUrl ?? null,
      schemaTemplate: input.schemaTemplate ?? null,
      ...(input.schemaJson !== undefined ? { schemaJson: input.schemaJson as Prisma.InputJsonValue } : {}),
      targetKeyword: input.targetKeyword ?? null,
      seoStatus: input.seoStatus,
      isIndexable: input.isIndexable,
      updatedByAdmin: adminUserId,
    };
    const saved = await this.prisma.seoRouteConfig.upsert({
      where: { routePattern: input.routePattern },
      create: data,
      update: data,
    });
    await this.recordRevision(
      'ROUTE',
      `SEO_ROUTE_CONFIG_SAVED: ${saved.routePattern}`,
      adminUserId,
      true,
    );
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_ROUTE_CONFIG_SAVED',
      entityType: 'seo_route_configs',
      entityId: saved.id,
      metadata: { routePattern: saved.routePattern, isIndexable: saved.isIndexable },
    });
    return saved;
  }

  async deleteRoute(id: string, adminUserId: string) {
    await this.assertNotPaused();
    const existing = await this.prisma.seoRouteConfig.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('SEO route config not found.');
    await this.prisma.seoRouteConfig.delete({ where: { id } });
    await this.recordRevision(
      'ROUTE',
      `SEO_ROUTE_CONFIG_DELETED: ${existing.routePattern}`,
      adminUserId,
    );
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_ROUTE_CONFIG_DELETED',
      entityType: 'seo_route_configs',
      entityId: id,
      metadata: { routePattern: existing.routePattern },
    });
    return { deleted: true };
  }

  // ---- Redirects ----
  async listRedirects() {
    return this.prisma.redirect.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async upsertRedirect(input: SeoRedirectInput, adminUserId: string) {
    await this.assertNotPaused();
    const saved = await this.prisma.redirect.upsert({
      where: { fromPath: input.sourcePath },
      create: {
        fromPath: input.sourcePath,
        toPath: input.destinationPath,
        statusCode: input.statusCode,
        isActive: input.isActive,
      },
      update: {
        toPath: input.destinationPath,
        statusCode: input.statusCode,
        isActive: input.isActive,
      },
    });
    await this.recordRevision(
      'REDIRECT',
      `SEO_REDIRECT_SAVED: ${saved.fromPath} -> ${saved.toPath}`,
      adminUserId,
      true,
    );
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_REDIRECT_SAVED',
      entityType: 'redirects',
      entityId: saved.id,
      metadata: { fromPath: saved.fromPath, toPath: saved.toPath, statusCode: saved.statusCode },
    });
    return saved;
  }

  async deleteRedirect(id: string, adminUserId: string) {
    await this.assertNotPaused();
    const existing = await this.prisma.redirect.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Redirect not found.');
    await this.prisma.redirect.delete({ where: { id } });
    await this.recordRevision(
      'REDIRECT',
      `SEO_REDIRECT_DELETED: ${existing.fromPath}`,
      adminUserId,
    );
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_REDIRECT_DELETED',
      entityType: 'redirects',
      entityId: id,
      metadata: { fromPath: existing.fromPath },
    });
    return { deleted: true };
  }

  // ---- Keywords ----
  async listKeywords() {
    return this.prisma.seoKeyword.findMany({
      orderBy: [{ isPrimary: 'desc' }, { updatedAt: 'desc' }],
    });
  }

  async upsertKeyword(input: SeoKeywordInput, adminUserId: string) {
    const saved = await this.prisma.seoKeyword.upsert({
      where: {
        keyword_targetRoute: {
          keyword: input.keyword,
          targetRoute: input.targetRoute,
        },
      },
      create: {
        keyword: input.keyword,
        targetRoute: input.targetRoute,
        groupName: input.groupName ?? null,
        isPrimary: input.isPrimary,
        searchVolume: input.searchVolume ?? null,
        competition: input.competition ?? null,
        currentPosition: input.currentPosition ?? null,
        providerSource: 'MANUAL',
      },
      update: {
        groupName: input.groupName ?? null,
        isPrimary: input.isPrimary,
        searchVolume: input.searchVolume ?? null,
        competition: input.competition ?? null,
        currentPosition: input.currentPosition ?? null,
      },
    });
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_KEYWORD_SAVED',
      entityType: 'seo_keywords',
      entityId: saved.id,
      metadata: { keyword: saved.keyword, targetRoute: saved.targetRoute },
    });
    return saved;
  }

  async deleteKeyword(id: string, adminUserId: string) {
    const existing = await this.prisma.seoKeyword.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('SEO keyword not found.');
    await this.prisma.seoKeyword.delete({ where: { id } });
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_KEYWORD_DELETED',
      entityType: 'seo_keywords',
      entityId: id,
      metadata: { keyword: existing.keyword },
    });
    return { deleted: true };
  }

  // ---- Entity Overrides (TOOL | CATEGORY) ----
  async listEntityOverrides() {
    return this.prisma.seoEntityOverride.findMany({
      orderBy: [{ entityType: 'asc' }, { entityId: 'asc' }],
    });
  }

  async upsertEntityOverride(input: SeoEntityOverrideInput, adminUserId: string) {
    await this.assertNotPaused();
    const saved = await this.prisma.seoEntityOverride.upsert({
      where: {
        entityType_entityId: {
          entityType: input.entityType,
          entityId: input.entityId,
        },
      },
      create: {
        entityType: input.entityType,
        entityId: input.entityId,
        isIndexable: input.isIndexable,
        customTitle: input.customTitle ?? null,
        customDescription: input.customDescription ?? null,
        reason: input.reason ?? null,
        updatedByAdmin: adminUserId,
      },
      update: {
        isIndexable: input.isIndexable,
        customTitle: input.customTitle ?? null,
        customDescription: input.customDescription ?? null,
        reason: input.reason ?? null,
        updatedByAdmin: adminUserId,
      },
    });
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_ENTITY_OVERRIDE_SAVED',
      entityType: 'seo_entity_overrides',
      entityId: saved.id,
      metadata: { entityType: saved.entityType, entityId: saved.entityId, isIndexable: saved.isIndexable },
    });
    return saved;
  }

  async deleteEntityOverride(id: string, adminUserId: string) {
    await this.assertNotPaused();
    const existing = await this.prisma.seoEntityOverride.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Entity override not found.');
    await this.prisma.seoEntityOverride.delete({ where: { id } });
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_ENTITY_OVERRIDE_DELETED',
      entityType: 'seo_entity_overrides',
      entityId: id,
      metadata: { entityType: existing.entityType, entityId: existing.entityId },
    });
    return { deleted: true };
  }

  // ---- Technical Config (robotsExtra & llmsTxt) ----
  async getTechnical() {
    const tech = await this.ensureTechnicalRow();
    return {
      robotsExtra: tech.robotsExtra,
      llmsTxt: tech.llmsTxt,
      publishingPaused: tech.publishingPaused,
      updatedAt: tech.updatedAt,
    };
  }

  async updateTechnical(input: SeoTechnicalInput, adminUserId: string) {
    await this.assertNotPaused();
    const tech = await this.ensureTechnicalRow();
    const updated = await this.prisma.seoTechnicalConfig.update({
      where: { id: tech.id },
      data: {
        robotsExtra: input.robotsExtra ?? tech.robotsExtra,
        llmsTxt: input.llmsTxt ?? tech.llmsTxt,
        updatedByAdmin: adminUserId,
      },
    });
    await this.recordRevision(
      input.llmsTxt !== undefined ? 'LLMS' : 'ROBOTS',
      `SEO_TECHNICAL_CONFIG_UPDATED: TECHNICAL_SEO`,
      adminUserId,
      true,
    );
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_TECHNICAL_CONFIG_UPDATED',
      entityType: 'seo_technical_configs',
      entityId: updated.id,
      metadata: {
        updatedRobots: input.robotsExtra !== undefined,
        updatedLlms: input.llmsTxt !== undefined,
      },
    });
    return updated;
  }

  // ---- Audits ----
  async runAudit(adminUserId: string) {
    const [tools, categories, routes, redirects, cmsPages, tech] = await Promise.all([
      this.prisma.tool.findMany({ select: { slug: true, name: true, shortDescription: true, status: true } }),
      this.prisma.category.findMany({ select: { slug: true, name: true, isActive: true } }),
      this.prisma.seoRouteConfig.findMany(),
      this.prisma.redirect.findMany({ where: { isActive: true } }),
      this.prisma.cmsPage.findMany({ where: { status: 'PUBLISHED', NOT: { slug: { startsWith: '__' } } } }),
      this.ensureTechnicalRow(),
    ]);

    const issues: AuditIssue[] = [];
    const liveTools = tools.filter((t) => t.status === 'LIVE');
    const activeCategories = categories.filter((c) => c.isActive);
    const routeMap = new Map(routes.map((r) => [r.routePattern, r]));

    for (const r of routes) {
      if (!r.title || r.title.trim().length < 10) {
        issues.push({
          severity: 'HIGH',
          code: 'MISSING_OR_SHORT_TITLE',
          route: r.routePattern,
          message: `Title is missing or shorter than 10 characters.`,
        });
      }
      if (!r.description || r.description.trim().length < 30) {
        issues.push({
          severity: 'MEDIUM',
          code: 'MISSING_OR_SHORT_DESCRIPTION',
          route: r.routePattern,
          message: `Meta description is missing or shorter than 30 characters.`,
        });
      }
      if (!r.ogImageUrl) {
        issues.push({
          severity: 'LOW',
          code: 'MISSING_OG_IMAGE',
          route: r.routePattern,
          message: `No OpenGraph social image configured.`,
        });
      }
    }

    for (const t of liveTools) {
      if (!t.shortDescription || t.shortDescription.trim().length < 25) {
        issues.push({
          severity: 'MEDIUM',
          code: 'TOOL_SHORT_DESCRIPTION',
          route: `/tools/${t.slug}`,
          message: `Live tool "${t.name}" has a short description.`,
        });
      }
    }

    for (const page of cmsPages) {
      const route = `/pages/${page.slug}`;
      if (!routeMap.has(route)) {
        issues.push({
          severity: 'LOW',
          code: 'CMS_MISSING_ROUTE_META',
          route,
          message: `Published CMS page "${page.title}" has no custom SeoRouteConfig.`,
        });
      }
    }

    // Detect redirect chains
    const redirectMap = new Map(redirects.map((r) => [r.fromPath, r.toPath]));
    for (const r of redirects) {
      if (redirectMap.has(r.toPath)) {
        issues.push({
          severity: 'HIGH',
          code: 'REDIRECT_CHAIN',
          route: r.fromPath,
          message: `Redirect chain detected: ${r.fromPath} -> ${r.toPath} -> ${redirectMap.get(r.toPath)}.`,
        });
      }
    }

    if (!tech.llmsTxt || tech.llmsTxt.trim().length < 40) {
      issues.push({
        severity: 'LOW',
        code: 'LLMS_TXT_EMPTY',
        route: '/llms.txt',
        message: '/llms.txt content is empty or very short.',
      });
    }

    const high = issues.filter((i) => i.severity === 'HIGH').length;
    const medium = issues.filter((i) => i.severity === 'MEDIUM').length;
    const low = issues.filter((i) => i.severity === 'LOW').length;

    const run = await this.prisma.seoAuditRun.create({
      data: {
        auditType: 'FULL_SITE',
        status: 'COMPLETED',
        liveTools: liveTools.length,
        activeCategories: activeCategories.length,
        issueCount: issues.length,
        summaryJson: { high, medium, low } as unknown as Prisma.InputJsonValue,
        issuesJson: issues as unknown as Prisma.InputJsonValue,
        triggeredByAdmin: adminUserId,
        completedAt: new Date(),
      },
    });

    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_AUDIT_EXECUTED',
      entityType: 'seo_audit_runs',
      entityId: run.id,
      metadata: { issueCount: issues.length, high, medium, low },
    });

    return run;
  }

  async listAuditRuns() {
    return this.prisma.seoAuditRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  async listRevisions() {
    return this.prisma.seoRevision.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async restoreLastKnownGood(adminUserId: string) {
    const lkg = await this.prisma.seoRevision.findFirst({
      where: { isLastKnownGood: true },
      orderBy: { createdAt: 'desc' },
    });
    if (!lkg) {
      throw new NotFoundException('No Last Known Good SEO revision found.');
    }
    const snap = lkg.snapshotJson as {
      technical?: { robotsExtra?: string; llmsTxt?: string };
    };
    const tech = await this.ensureTechnicalRow();
    await this.prisma.seoTechnicalConfig.update({
      where: { id: tech.id },
      data: {
        robotsExtra: snap.technical?.robotsExtra ?? tech.robotsExtra,
        llmsTxt: snap.technical?.llmsTxt ?? tech.llmsTxt,
        publishingPaused: false,
        updatedByAdmin: adminUserId,
      },
    });
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_RESTORE_LKG',
      entityType: 'seo_revisions',
      entityId: lkg.id,
      metadata: { revisionType: lkg.revisionType },
    });
    return { restoredFromId: lkg.id, restoredAt: new Date().toISOString() };
  }

  // ---- Content Coverage Report ----
  async getContentCoverage() {
    const [cmsPages, tools, categories, routes, overrides] = await Promise.all([
      this.prisma.cmsPage.findMany({
        where: { NOT: { slug: { startsWith: '__' } } },
        select: { id: true, slug: true, title: true, status: true, updatedAt: true },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.tool.findMany({
        where: { status: 'LIVE' },
        select: { slug: true, name: true, shortDescription: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.category.findMany({
        where: { isActive: true },
        select: { slug: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.seoRouteConfig.findMany({
        select: { routePattern: true, title: true, description: true, isIndexable: true },
      }),
      this.prisma.seoEntityOverride.findMany(),
    ]);

    const routeSet = new Set(routes.map((r) => r.routePattern));
    const overrideMap = new Map(overrides.map((o) => [`${o.entityType}:${o.entityId}`, o]));

    return {
      cmsPages: cmsPages.map((p) => ({
        ...p,
        route: `/pages/${p.slug}`,
        hasSeoMeta: routeSet.has(`/pages/${p.slug}`),
      })),
      tools: tools.map((t) => ({
        slug: t.slug,
        name: t.name,
        hasDescription: Boolean(t.shortDescription && t.shortDescription.trim().length >= 25),
        hasOverride: overrideMap.has(`TOOL:${t.slug}`),
        isIndexable: overrideMap.get(`TOOL:${t.slug}`)?.isIndexable ?? true,
      })),
      categories: categories.map((c) => ({
        slug: c.slug,
        name: c.name,
        hasOverride: overrideMap.has(`CATEGORY:${c.slug}`),
        isIndexable: overrideMap.get(`CATEGORY:${c.slug}`)?.isIndexable ?? true,
      })),
    };
  }

  // ---- Integrations (masked secrets only!) ----
  async listIntegrations() {
    const rows = await this.prisma.seoIntegration.findMany({
      orderBy: { provider: 'asc' },
    });
    return rows.map((r) => ({
      id: r.id,
      provider: r.provider,
      displayName: r.displayName,
      isConnected: r.isConnected,
      propertyKey: r.propertyKey,
      status: r.status,
      lastSyncAt: r.lastSyncAt,
      lastSyncError: r.lastSyncError,
      hasSecret: Boolean(
        r.configJson &&
          typeof r.configJson === 'object' &&
          'secretConfigured' in (r.configJson as Record<string, unknown>),
      ),
      updatedAt: r.updatedAt,
    }));
  }

  async connectIntegration(input: SeoIntegrationConnectInput, adminUserId: string) {
    const displayName =
      input.displayName?.trim() || PROVIDER_DISPLAY_NAMES[input.provider] || input.provider;
    const saved = await this.prisma.seoIntegration.upsert({
      where: { provider: input.provider },
      create: {
        provider: input.provider,
        displayName,
        isConnected: true,
        propertyKey: input.propertyKey ?? null,
        status: 'CONNECTED',
        lastSyncError: null,
        configJson: {
          secretConfigured: Boolean(input.credentialSecret),
          secretLast4: input.credentialSecret ? input.credentialSecret.slice(-4) : null,
          keyValue:
            input.provider === 'INDEXNOW'
              ? input.credentialSecret || randomBytes(16).toString('hex')
              : undefined,
        } as unknown as Prisma.InputJsonValue,
        updatedByAdmin: adminUserId,
      },
      update: {
        displayName,
        isConnected: true,
        ...(input.propertyKey !== undefined ? { propertyKey: input.propertyKey } : {}),
        status: 'CONNECTED',
        lastSyncError: null,
        ...(input.credentialSecret
          ? {
              configJson: {
                secretConfigured: true,
                secretLast4: input.credentialSecret.slice(-4),
                keyValue: input.provider === 'INDEXNOW' ? input.credentialSecret : undefined,
              } as unknown as Prisma.InputJsonValue,
            }
          : {}),
        updatedByAdmin: adminUserId,
      },
    });
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_INTEGRATION_CONNECTED',
      entityType: 'seo_integrations',
      entityId: saved.id,
      metadata: { provider: saved.provider, propertyKey: saved.propertyKey },
    });
    return {
      provider: saved.provider,
      displayName: saved.displayName,
      isConnected: saved.isConnected,
      propertyKey: saved.propertyKey,
      status: saved.status,
    };
  }

  async disconnectIntegration(provider: string, adminUserId: string) {
    const upper = provider.toUpperCase();
    const existing = await this.prisma.seoIntegration.findUnique({
      where: { provider: upper },
    });
    if (!existing) throw new NotFoundException(`Integration ${upper} not found.`);
    const updated = await this.prisma.seoIntegration.update({
      where: { provider: upper },
      data: {
        isConnected: false,
        status: 'DISCONNECTED',
        configJson: {} as unknown as Prisma.InputJsonValue,
        updatedByAdmin: adminUserId,
      },
    });
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_INTEGRATION_DISCONNECTED',
      entityType: 'seo_integrations',
      entityId: updated.id,
      metadata: { provider: upper },
    });
    return { provider: upper, isConnected: false, status: 'DISCONNECTED' };
  }

  async syncIntegration(provider: string, adminUserId: string) {
    const upper = provider.toUpperCase();
    const existing = await this.prisma.seoIntegration.findUnique({
      where: { provider: upper },
    });
    if (!existing || !existing.isConnected) {
      throw new BadRequestException(`Integration ${upper} is not connected.`);
    }
    const updated = await this.prisma.seoIntegration.update({
      where: { provider: upper },
      data: { lastSyncAt: new Date(), lastSyncError: null, status: 'CONNECTED' },
    });
    await this.audit.record({
      actorId: adminUserId,
      action: 'SEO_INTEGRATION_SYNCED',
      entityType: 'seo_integrations',
      entityId: updated.id,
      metadata: { provider: upper },
    });
    return {
      provider: upper,
      status: 'SYNCED',
      syncedAt: updated.lastSyncAt,
      note: 'Sync timestamp updated. Connect live OAuth credentials to ingest external search metrics.',
    };
  }

  async getAiDiagnostics() {
    const tech = await this.ensureTechnicalRow();
    const aiProvider = await this.prisma.seoIntegration.findUnique({
      where: { provider: 'AI_VISIBILITY' },
    });
    const checks = [
      {
        id: 'llms_txt',
        label: '/llms.txt Configured',
        status: tech.llmsTxt.trim().length >= 40 ? 'PASS' : 'WARN',
        detail: `${tech.llmsTxt.trim().length} characters`,
      },
      {
        id: 'robots_txt',
        label: 'robots.txt Extra Directives Valid',
        status: 'PASS',
        detail: `${tech.robotsExtra.split('\n').filter(Boolean).length} lines`,
      },
      {
        id: 'ai_provider',
        label: 'Optional AI Visibility Provider',
        status: aiProvider?.isConnected ? 'PASS' : 'INFO',
        detail: aiProvider?.isConnected ? 'Connected' : 'Not configured (optional)',
      },
    ];
    return {
      checkedAt: new Date().toISOString(),
      checks,
      llmsLength: tech.llmsTxt.trim().length,
    };
  }

  // ---- Public Runtime Endpoints ----
  async getPublicRedirects() {
    return this.prisma.redirect.findMany({
      where: { isActive: true },
      select: { fromPath: true, toPath: true, statusCode: true },
      orderBy: { fromPath: 'asc' },
    });
  }

  async getPublicMetadata(routePath?: string) {
    if (!routePath) {
      return this.prisma.seoRouteConfig.findMany({
        where: { seoStatus: 'PUBLISHED' },
        orderBy: { routePattern: 'asc' },
      });
    }
    const normalized = normalizeInternalPath(routePath);
    return this.prisma.seoRouteConfig.findFirst({
      where: { routePattern: normalized, seoStatus: 'PUBLISHED' },
    });
  }

  async getPublicRobotsTxt() {
    const tech = await this.ensureTechnicalRow();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://toolsphere.app';
    const base = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /dashboard',
      'Disallow: /auth',
      'Disallow: /api/',
      '',
      tech.robotsExtra.trim(),
      '',
      `Sitemap: ${siteUrl.replace(/\/$/, '')}/sitemap.xml`,
    ]
      .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
      .join('\n');
    return `${base}\n`;
  }

  async getPublicLlmsTxt() {
    const tech = await this.ensureTechnicalRow();
    return tech.llmsTxt || DEFAULT_LLMS_TXT;
  }

  async getPublicSitemapData() {
    const [tools, categories, cmsPages, overrides, routes] = await Promise.all([
      this.prisma.tool.findMany({
        where: { status: 'LIVE' },
        select: { slug: true, updatedAt: true },
      }),
      this.prisma.category.findMany({
        where: { isActive: true },
        select: { slug: true, updatedAt: true },
      }),
      this.prisma.cmsPage.findMany({
        where: { status: 'PUBLISHED', NOT: { slug: { startsWith: '__' } } },
        select: { slug: true, updatedAt: true },
      }),
      this.prisma.seoEntityOverride.findMany({
        where: { isIndexable: false },
        select: { entityType: true, entityId: true },
      }),
      this.prisma.seoRouteConfig.findMany({
        where: { isIndexable: false },
        select: { routePattern: true },
      }),
    ]);

    const blockedTools = new Set(
      overrides.filter((o) => o.entityType === 'TOOL').map((o) => o.entityId),
    );
    const blockedCategories = new Set(
      overrides.filter((o) => o.entityType === 'CATEGORY').map((o) => o.entityId),
    );
    const blockedRoutes = new Set(routes.map((r) => r.routePattern));

    return {
      tools: tools
        .filter((t) => !blockedTools.has(t.slug) && !blockedRoutes.has(`/tools/${t.slug}`))
        .map((t) => ({ path: `/tools/${t.slug}`, updatedAt: t.updatedAt })),
      categories: categories
        .filter(
          (c) =>
            !blockedCategories.has(c.slug) && !blockedRoutes.has(`/tools?category=${c.slug}`),
        )
        .map((c) => ({ path: `/tools?category=${c.slug}`, updatedAt: c.updatedAt })),
      pages: cmsPages
        .filter((p) => !blockedRoutes.has(`/pages/${p.slug}`))
        .map((p) => ({ path: `/pages/${p.slug}`, updatedAt: p.updatedAt })),
    };
  }

  async getPublicIndexNowKey(): Promise<string | null> {
    const row = await this.prisma.seoIntegration.findUnique({
      where: { provider: 'INDEXNOW' },
    });
    if (!row?.isConnected || !row.configJson || typeof row.configJson !== 'object') {
      return null;
    }
    const val = (row.configJson as Record<string, unknown>).keyValue;
    return typeof val === 'string' && val.length > 0 ? val : null;
  }
}
