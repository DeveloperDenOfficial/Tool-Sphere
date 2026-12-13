import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AdminAuthGuard,
  type AuthenticatedRequest,
  RequirePermissions,
  RequireRoles,
} from '../identity/auth.guard.js';
import { SeoService } from './seo.service.js';
import {
  SeoDataForSeoResearchSchema,
  SeoEntityOverrideInputSchema,
  SeoIndexNowSubmitSchema,
  SeoInspectUrlSchema,
  SeoIntegrationConnectSchema,
  SeoKeywordInputSchema,
  SeoPublishingPauseSchema,
  SeoRedirectInputSchema,
  SeoRouteConfigInputSchema,
  SeoSitemapSubmitSchema,
  SeoTechnicalInputSchema,
} from './seo.validators.js';

function parseOrThrow<T>(
  parsed: { success: true; data: T } | { success: false; error: { issues: Array<{ message: string }> } },
): T {
  if (!parsed.success) {
    throw new BadRequestException(
      parsed.error.issues.map((i) => i.message).join(' '),
    );
  }
  return parsed.data;
}

@Controller('admin/seo')
@UseGuards(AdminAuthGuard)
export class SeoAdminController {
  constructor(private readonly seo: SeoService) {}

  @Get('overview')
  @RequirePermissions('view')
  getOverview() {
    return this.seo.getOverview();
  }

  @Get('status')
  @RequirePermissions('view')
  getStatus() {
    return this.seo.getStatus();
  }

  @Get('content-coverage')
  @RequirePermissions('view')
  getContentCoverage() {
    return this.seo.getContentCoverage();
  }

  // ---- Route Meta ----
  @Get('routes')
  @RequirePermissions('view')
  listRoutes() {
    return this.seo.listRoutes();
  }

  @Post('routes')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  upsertRoute(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoRouteConfigInputSchema.safeParse(body));
    return this.seo.upsertRoute(input, req.principal?.userId ?? 'system');
  }

  @Delete('routes/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('delete')
  deleteRoute(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.seo.deleteRoute(id, req.principal?.userId ?? 'system');
  }

  // ---- Redirects ----
  @Get('redirects')
  @RequirePermissions('view')
  listRedirects() {
    return this.seo.listRedirects();
  }

  @Post('redirects')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  upsertRedirect(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoRedirectInputSchema.safeParse(body));
    return this.seo.upsertRedirect(input, req.principal?.userId ?? 'system');
  }

  @Delete('redirects/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('delete')
  deleteRedirect(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.seo.deleteRedirect(id, req.principal?.userId ?? 'system');
  }

  // ---- Keywords ----
  @Get('keywords')
  @RequirePermissions('view')
  listKeywords() {
    return this.seo.listKeywords();
  }

  @Post('keywords')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  upsertKeyword(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoKeywordInputSchema.safeParse(body));
    return this.seo.upsertKeyword(input, req.principal?.userId ?? 'system');
  }

  @Delete('keywords/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('delete')
  deleteKeyword(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.seo.deleteKeyword(id, req.principal?.userId ?? 'system');
  }

  // ---- Entity Overrides (TOOL | CATEGORY) ----
  @Get('entity-overrides')
  @RequirePermissions('view')
  listEntityOverrides() {
    return this.seo.listEntityOverrides();
  }

  @Post('entity-overrides')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  upsertEntityOverride(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoEntityOverrideInputSchema.safeParse(body));
    return this.seo.upsertEntityOverride(input, req.principal?.userId ?? 'system');
  }

  @Delete('entity-overrides/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('delete')
  deleteEntityOverride(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.seo.deleteEntityOverride(id, req.principal?.userId ?? 'system');
  }

  // ---- Technical (robotsExtra & llmsTxt) ----
  @Get('technical')
  @RequirePermissions('view')
  getTechnical() {
    return this.seo.getTechnical();
  }

  @Put('technical')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  updateTechnical(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoTechnicalInputSchema.safeParse(body));
    return this.seo.updateTechnical(input, req.principal?.userId ?? 'system');
  }

  // ---- Audits & Revisions ----
  @Post('audit/run')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  runAudit(@Req() req: AuthenticatedRequest) {
    return this.seo.runAudit(req.principal?.userId ?? 'system');
  }

  @Get('audit/runs')
  @RequirePermissions('view')
  listAuditRuns() {
    return this.seo.listAuditRuns();
  }

  @Get('revisions')
  @RequirePermissions('view')
  listRevisions() {
    return this.seo.listRevisions();
  }

  // ---- Super Admin Controls ----
  @Put('publishing-pause')
  @RequireRoles('SUPER_ADMIN')
  @RequirePermissions('configure')
  setPublishingPause(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoPublishingPauseSchema.safeParse(body));
    return this.seo.setPublishingPause(input.paused, req.principal?.userId ?? 'system');
  }

  @Post('restore-lkg')
  @RequireRoles('SUPER_ADMIN')
  @RequirePermissions('configure')
  restoreLkg(@Req() req: AuthenticatedRequest) {
    return this.seo.restoreLastKnownGood(req.principal?.userId ?? 'system');
  }

  // ---- Integrations & AI Search ----
  @Get('integrations')
  @RequirePermissions('view')
  listIntegrations() {
    return this.seo.listIntegrations();
  }

  @Post('integrations/connect')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  connectIntegration(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoIntegrationConnectSchema.safeParse(body));
    return this.seo.connectIntegration(input, req.principal?.userId ?? 'system');
  }

  @Post('integrations/:provider/sync')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  syncIntegration(
    @Param('provider') provider: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.seo.syncIntegration(provider, req.principal?.userId ?? 'system');
  }

  @Post('integrations/:provider/disconnect')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  disconnectIntegration(
    @Param('provider') provider: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.seo.disconnectIntegration(provider, req.principal?.userId ?? 'system');
  }

  @Post('integrations/gsc/inspect-url')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  inspectUrl(@Body() body: unknown) {
    const input = parseOrThrow(SeoInspectUrlSchema.safeParse(body));
    return {
      url: input.url,
      status: 'REQUIRES_LIVE_OAUTH',
      message:
        'Configure Google Search Console OAuth credentials in Integrations to inspect live index status.',
    };
  }

  @Post('integrations/sitemap/submit')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  submitSitemap(@Body() body: unknown) {
    const input = parseOrThrow(SeoSitemapSubmitSchema.safeParse(body));
    return {
      provider: input.provider,
      sitemapUrl: input.sitemapUrl,
      status: 'QUEUED',
      message: `Sitemap submission recorded for ${input.provider}. Connect live webmaster credentials to complete remote ping.`,
    };
  }

  @Post('integrations/indexnow/submit')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  submitIndexNow(@Body() body: unknown) {
    const input = parseOrThrow(SeoIndexNowSubmitSchema.safeParse(body));
    return {
      submittedCount: input.urls.length,
      urls: input.urls,
      status: 'QUEUED',
      message:
        'IndexNow URLs validated and queued. Configure the IndexNow key in Integrations to dispatch live pushes.',
    };
  }

  @Post('advanced/connect')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  connectAdvanced(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoIntegrationConnectSchema.safeParse(body));
    return this.seo.connectIntegration(input, req.principal?.userId ?? 'system');
  }

  @Post('advanced/dataforseo/research')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  researchKeywords(@Body() body: unknown) {
    const input = parseOrThrow(SeoDataForSeoResearchSchema.safeParse(body));
    return {
      status: 'REQUIRES_DATAFORSEO_KEY',
      keywords: input.keywords,
      results: [],
      message:
        'Save a DataForSEO API key to retrieve third-party search volume and difficulty estimates.',
    };
  }

  @Post('advanced/ai-diagnostics/run')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  runAiDiagnostics() {
    return this.seo.getAiDiagnostics();
  }

  @Get('advanced/ai-visibility/report')
  @RequirePermissions('view')
  getAiVisibilityReport() {
    return this.seo.getAiDiagnostics();
  }
}
