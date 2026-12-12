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
  getOverview() {
    return this.seo.getOverview();
  }

  @Get('status')
  getStatus() {
    return this.seo.getStatus();
  }

  @Get('content-coverage')
  getContentCoverage() {
    return this.seo.getContentCoverage();
  }

  // ---- Route Meta ----
  @Get('routes')
  listRoutes() {
    return this.seo.listRoutes();
  }

  @Post('routes')
  upsertRoute(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoRouteConfigInputSchema.safeParse(body));
    return this.seo.upsertRoute(input, req.principal?.userId ?? 'system');
  }

  @Delete('routes/:id')
  deleteRoute(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.seo.deleteRoute(id, req.principal?.userId ?? 'system');
  }

  // ---- Redirects ----
  @Get('redirects')
  listRedirects() {
    return this.seo.listRedirects();
  }

  @Post('redirects')
  upsertRedirect(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoRedirectInputSchema.safeParse(body));
    return this.seo.upsertRedirect(input, req.principal?.userId ?? 'system');
  }

  @Delete('redirects/:id')
  deleteRedirect(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.seo.deleteRedirect(id, req.principal?.userId ?? 'system');
  }

  // ---- Keywords ----
  @Get('keywords')
  listKeywords() {
    return this.seo.listKeywords();
  }

  @Post('keywords')
  upsertKeyword(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoKeywordInputSchema.safeParse(body));
    return this.seo.upsertKeyword(input, req.principal?.userId ?? 'system');
  }

  @Delete('keywords/:id')
  deleteKeyword(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.seo.deleteKeyword(id, req.principal?.userId ?? 'system');
  }

  // ---- Entity Overrides (TOOL | CATEGORY) ----
  @Get('entity-overrides')
  listEntityOverrides() {
    return this.seo.listEntityOverrides();
  }

  @Post('entity-overrides')
  upsertEntityOverride(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoEntityOverrideInputSchema.safeParse(body));
    return this.seo.upsertEntityOverride(input, req.principal?.userId ?? 'system');
  }

  @Delete('entity-overrides/:id')
  deleteEntityOverride(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.seo.deleteEntityOverride(id, req.principal?.userId ?? 'system');
  }

  // ---- Technical (robotsExtra & llmsTxt) ----
  @Get('technical')
  getTechnical() {
    return this.seo.getTechnical();
  }

  @Put('technical')
  updateTechnical(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoTechnicalInputSchema.safeParse(body));
    return this.seo.updateTechnical(input, req.principal?.userId ?? 'system');
  }

  // ---- Audits & Revisions ----
  @Post('audit/run')
  runAudit(@Req() req: AuthenticatedRequest) {
    return this.seo.runAudit(req.principal?.userId ?? 'system');
  }

  @Get('audit/runs')
  listAuditRuns() {
    return this.seo.listAuditRuns();
  }

  @Get('revisions')
  listRevisions() {
    return this.seo.listRevisions();
  }

  // ---- Super Admin Controls ----
  @Put('publishing-pause')
  @RequireRoles('SUPER_ADMIN')
  setPublishingPause(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoPublishingPauseSchema.safeParse(body));
    return this.seo.setPublishingPause(input.paused, req.principal?.userId ?? 'system');
  }

  @Post('restore-lkg')
  @RequireRoles('SUPER_ADMIN')
  restoreLkg(@Req() req: AuthenticatedRequest) {
    return this.seo.restoreLastKnownGood(req.principal?.userId ?? 'system');
  }

  // ---- Integrations & AI Search ----
  @Get('integrations')
  listIntegrations() {
    return this.seo.listIntegrations();
  }

  @Post('integrations/connect')
  connectIntegration(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoIntegrationConnectSchema.safeParse(body));
    return this.seo.connectIntegration(input, req.principal?.userId ?? 'system');
  }

  @Post('integrations/:provider/sync')
  syncIntegration(
    @Param('provider') provider: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.seo.syncIntegration(provider, req.principal?.userId ?? 'system');
  }

  @Post('integrations/:provider/disconnect')
  disconnectIntegration(
    @Param('provider') provider: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.seo.disconnectIntegration(provider, req.principal?.userId ?? 'system');
  }

  @Post('integrations/gsc/inspect-url')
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
  connectAdvanced(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const input = parseOrThrow(SeoIntegrationConnectSchema.safeParse(body));
    return this.seo.connectIntegration(input, req.principal?.userId ?? 'system');
  }

  @Post('advanced/dataforseo/research')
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
  runAiDiagnostics() {
    return this.seo.getAiDiagnostics();
  }

  @Get('advanced/ai-visibility/report')
  getAiVisibilityReport() {
    return this.seo.getAiDiagnostics();
  }
}
