import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  AdminAuthGuard,
  type AuthenticatedRequest,
  RequirePermissions,
  RequireRoles,
} from '../identity/auth.guard.js';
import { AdminService } from './admin.service.js';
import { EmailProvider } from '../notifications/email.provider.js';
import { PrismaService } from '../prisma/prisma.service.js';

const UpdateToolSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  shortDescription: z.string().trim().min(5).max(300).optional(),
  accessTier: z.enum(['FREE', 'PRO']).optional(),
  status: z.enum(['DRAFT', 'LIVE', 'DISABLED']).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  synonyms: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
});

const CreateCategorySchema = z.object({
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(4).max(300),
  sortOrder: z.number().int().min(0).max(999).default(50),
  minToolsToShow: z.number().int().min(1).max(50).default(1),
  isActive: z.boolean().default(true),
});

const UpdateCategorySchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().min(4).max(300).optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
  minToolsToShow: z.number().int().min(1).max(50).optional(),
  isActive: z.boolean().optional(),
});

const UpdateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

const AddUserNoteSchema = z.object({
  note: z.string().trim().min(2).max(2000),
});

const UpdateUserProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().email().max(180).optional(),
  emailVerified: z.boolean().optional(),
  accountMode: z.enum(['PERSONAL', 'BUSINESS']).optional(),
});

const AdjustUserCreditsSchema = z.object({
  deltaCredits: z.number().int().refine((v) => v !== 0, 'Must be non-zero').refine((v) => Math.abs(v) <= 1_000_000, 'Max ±1,000,000 per adjustment'),
  reason: z.string().trim().min(3).max(500),
});

const AssignRoleSchema = z.object({
  roleCode: z.string().trim().min(1).nullable(),
});

const CreateCmsPageSchema = z.object({
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/),
  title: z.string().trim().min(2).max(160),
  bodyMd: z.string().max(100000),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
});

const UpdateCmsPageSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  bodyMd: z.string().max(100000).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
});

const CreateRedirectSchema = z.object({
  fromPath: z.string().trim().min(1).startsWith('/'),
  toPath: z.string().trim().min(1),
  statusCode: z.enum(['301', '302']).transform((v) => Number(v)),
});

const UpdatePlanSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  monthlyPriceMinor: z.number().int().min(0).optional(),
  annualPriceMinor: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
  limitsJson: z.record(z.string(), z.unknown()).optional(),
});

const UpdateTicketSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
});

const TicketReplySchema = z.object({
  body: z.string().trim().min(1).max(4000),
});

const CreateIncidentSchema = z.object({
  severity: z.enum(['INFO', 'WARNING', 'CRITICAL']).default('WARNING'),
  source: z.string().trim().min(2).max(60),
  title: z.string().trim().min(3).max(160),
  details: z.string().trim().max(2000).optional(),
});

const UpdateIncidentSchema = z.object({
  status: z.enum(['OPEN', 'ACKNOWLEDGED', 'RESOLVED']),
});

const UpdateToolSeoSchema = z.object({
  metaTitle: z.string().trim().max(100).optional(),
  metaDescription: z.string().trim().max(200).optional(),
  noIndex: z.boolean().optional(),
});

const CreateAnnouncementSchema = z.object({
  text: z.string().trim().min(3).max(300),
  linkUrl: z.string().trim().max(300).optional(),
  linkLabel: z.string().trim().max(60).optional(),
  type: z.enum(['INFO', 'SUCCESS', 'WARNING', 'URGENT']).default('INFO'),
  priority: z.number().int().min(0).max(100).default(0),
  targetAudience: z.enum(['ALL', 'GUESTS', 'SIGNED_IN']).default('ALL'),
  isDismissible: z.boolean().default(true),
  isActive: z.boolean().default(true),
  expiresAt: z.string().datetime().optional().nullable(),
});

const UpdateAnnouncementSchema = z.object({
  isActive: z.boolean().optional(),
  text: z.string().trim().min(3).max(300).optional(),
  priority: z.number().int().min(0).max(100).optional(),
});

const CreateAlertRecipientSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254),
  severities: z.array(z.enum(['INFO', 'WARNING', 'CRITICAL'])).min(1).default(['WARNING', 'CRITICAL']),
  isActive: z.boolean().default(true),
});

const UpdateAlertRecipientSchema = z.object({
  isActive: z.boolean().optional(),
  severities: z.array(z.enum(['INFO', 'WARNING', 'CRITICAL'])).min(1).optional(),
});

const CreateAiKnowledgeSchema = z.object({
  toolSlug: z.string().trim().max(120).optional(),
  title: z.string().trim().min(3).max(160),
  content: z.string().trim().min(10).max(8000),
});

const GrantCreditsSchema = z.object({
  email: z.string().trim().email().max(254),
  amount: z.number().int().min(1).max(10000),
  reason: z.string().trim().min(2).max(200),
});

function compact<T extends Record<string, unknown>>(obj: T): Partial<{ [K in keyof T]: Exclude<T[K], undefined> }> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Partial<{ [K in keyof T]: Exclude<T[K], undefined> }>;
}

@Controller('admin')
@UseGuards(AdminAuthGuard)
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly email: EmailProvider,
    private readonly prisma: PrismaService,
  ) {}

  @Get('overview')
  @RequirePermissions('view')
  overview(@Query('days') daysRaw?: string) {
    const days = daysRaw ? Number.parseInt(daysRaw, 10) : 7;
    return this.admin.getOverview(Number.isFinite(days) ? days : 7);
  }

  @Get('tools')
  @RequirePermissions('view')
  async listTools(
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('category') category?: string,
  ) {
    const page = pageRaw ? Number.parseInt(pageRaw, 10) : undefined;
    const pageSize = pageSizeRaw ? Number.parseInt(pageSizeRaw, 10) : undefined;
    return this.admin.listTools({
      ...(page && Number.isFinite(page) ? { page } : {}),
      ...(pageSize && Number.isFinite(pageSize) ? { pageSize } : {}),
      ...(q ? { q } : {}),
      ...(status ? { status } : {}),
      ...(category ? { category } : {}),
    });
  }

  @Patch('tools/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'TOOL_MANAGER')
  @RequirePermissions('edit')
  updateTool(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = UpdateToolSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.updateTool(id, compact(parsed.data), req.principal!.userId, req.ip);
  }

  @Get('categories')
  @RequirePermissions('view')
  async listCategories() {
    const categories = await this.admin.listCategories();
    return { categories };
  }

  @Post('categories')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'TOOL_MANAGER')
  @RequirePermissions('create')
  createCategory(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = CreateCategorySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.createCategory(parsed.data, req.principal!.userId, req.ip);
  }

  @Patch('categories/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'TOOL_MANAGER')
  @RequirePermissions('edit')
  updateCategory(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = UpdateCategorySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.updateCategory(id, compact(parsed.data), req.principal!.userId, req.ip);
  }

  @Get('users')
  @RequirePermissions('view')
  async listUsers(
    @Query('q') q?: string,
    @Query('filter') filter?: string,
    @Query('registeredWithin') registeredWithin?: string,
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
  ) {
    const page = pageRaw ? Number.parseInt(pageRaw, 10) : undefined;
    const pageSize = pageSizeRaw ? Number.parseInt(pageSizeRaw, 10) : undefined;
    return this.admin.listUsers({
      ...(q ? { q } : {}),
      ...(filter ? { filter } : {}),
      ...(registeredWithin ? { registeredWithin } : {}),
      ...(page && Number.isFinite(page) ? { page } : {}),
      ...(pageSize && Number.isFinite(pageSize) ? { pageSize } : {}),
    });
  }

  @Get('users/:id/dossier')
  @RequirePermissions('view')
  getUserDossier(@Param('id') id: string) {
    return this.admin.getUserDossier(id);
  }

  @Patch('users/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('edit')
  updateUserProfile(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = UpdateUserProfileSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.updateUserProfile(id, parsed.data, req.principal!.userId, req.ip);
  }

  @Post('users/:id/reset-2fa')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  resetUserTwoFactor(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.admin.resetUserTwoFactor(id, req.principal!.userId, req.ip);
  }

  @Post('users/:id/credits/adjust')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'BILLING_MANAGER')
  @RequirePermissions('edit')
  adjustUserCredits(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = AdjustUserCreditsSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.adjustUserCredits(
      id,
      parsed.data.deltaCredits,
      parsed.data.reason,
      req.principal!.userId,
      req.ip,
    );
  }

  @Post('users/:id/notes')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'SUPPORT')
  @RequirePermissions('edit')
  addUserNote(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = AddUserNoteSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.addUserNote(id, parsed.data.note, req.principal!.userId, req.ip);
  }

  @Post('users/:id/revoke-sessions')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'SUPPORT')
  @RequirePermissions('edit')
  revokeUserSessions(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.admin.revokeUserSessions(id, req.principal!.userId, req.ip);
  }

  @Patch('users/:id/status')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'SUPPORT')
  @RequirePermissions('edit')
  updateUserStatus(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = UpdateUserStatusSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.updateUserStatus(id, parsed.data.isActive, req.principal!.userId, req.ip);
  }

  @Get('roles')
  @RequirePermissions('view')
  async listRoles() {
    const roles = await this.admin.listRoles();
    return { roles };
  }

  @Post('users/:id/role')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  assignRole(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = AssignRoleSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.assignAdminRole(id, parsed.data.roleCode, req.principal!.userId, req.ip);
  }

  @Get('cms/pages')
  @RequirePermissions('view')
  async listCmsPages() {
    const pages = await this.admin.listCmsPages();
    return { pages };
  }

  @Post('cms/pages')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('create')
  createCmsPage(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = CreateCmsPageSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.createCmsPage(parsed.data, req.principal!.userId, req.ip);
  }

  @Patch('cms/pages/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  updateCmsPage(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = UpdateCmsPageSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.updateCmsPage(id, compact(parsed.data), req.principal!.userId, req.ip);
  }

  @Delete('cms/pages/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('delete')
  deleteCmsPage(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.admin.deleteCmsPage(id, req.principal!.userId, req.ip);
  }

  @Get('cms/pages/:id/revisions')
  @RequirePermissions('view')
  async listCmsRevisions(@Param('id') id: string) {
    const revisions = await this.admin.listCmsRevisions(id);
    return { revisions };
  }

  @Post('cms/pages/:id/rollback/:revisionId')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('publish')
  rollbackCmsPage(
    @Param('id') id: string,
    @Param('revisionId') revisionId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.admin.rollbackCmsPage(id, revisionId, req.principal!.userId, req.ip);
  }

  @Get('redirects')
  @RequirePermissions('view')
  async listRedirects() {
    const redirects = await this.admin.listRedirects();
    return { redirects };
  }

  @Post('redirects')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('create')
  createRedirect(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = CreateRedirectSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.createRedirect(parsed.data, req.principal!.userId, req.ip);
  }

  @Delete('redirects/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('delete')
  deleteRedirect(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.admin.deleteRedirect(id, req.principal!.userId, req.ip);
  }

  @Get('plans')
  @RequirePermissions('view')
  async listPlans() {
    const plans = await this.admin.listPlans();
    return { plans };
  }

  @Get('subscriptions')
  @RequirePermissions('view')
  async listSubscriptions(
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
  ) {
    const page = pageRaw ? Number.parseInt(pageRaw, 10) : 1;
    const pageSize = pageSizeRaw ? Number.parseInt(pageSizeRaw, 10) : 10;
    return this.admin.listSubscriptions(
      Number.isFinite(page) ? page : 1,
      Number.isFinite(pageSize) ? pageSize : 10,
    );
  }

  @Patch('plans/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'BILLING_MANAGER')
  @RequirePermissions('configure')
  updatePlan(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = UpdatePlanSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const data = compact(parsed.data) as {
      name?: string;
      monthlyPriceMinor?: number;
      annualPriceMinor?: number;
      isActive?: boolean;
      limitsJson?: Prisma.InputJsonValue;
    };
    return this.admin.updatePlan(id, data, req.principal!.userId, req.ip);
  }

  @Get('tickets')
  @RequirePermissions('view')
  async listTickets(@Query('status') status?: string) {
    const tickets = await this.admin.listTickets(status);
    return { tickets };
  }

  @Patch('tickets/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'SUPPORT')
  @RequirePermissions('edit')
  updateTicket(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = UpdateTicketSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.updateTicketStatus(id, parsed.data.status, req.principal!.userId, req.ip);
  }

  @Get('tickets/:id')
  @RequirePermissions('view')
  getTicketThread(@Param('id') id: string) {
    return this.admin.getTicketThread(id);
  }

  @Post('tickets/:id/reply')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'SUPPORT')
  @RequirePermissions('edit')
  replyToTicket(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = TicketReplySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.replyToTicket(id, parsed.data.body, req.principal!.userId, req.ip);
  }

  @Get('monitoring/incidents')
  @RequirePermissions('view')
  listIncidents(
    @Query('page') pageRaw?: string,
    @Query('pageSize') pageSizeRaw?: string,
    @Query('status') status?: string,
  ) {
    const page = pageRaw ? Number.parseInt(pageRaw, 10) : 1;
    const pageSize = pageSizeRaw ? Number.parseInt(pageSizeRaw, 10) : 10;
    return this.admin.listIncidents({
      page: Number.isFinite(page) ? page : 1,
      pageSize: Number.isFinite(pageSize) ? pageSize : 10,
      ...(status ? { status } : {}),
    });
  }

  @Post('monitoring/incidents')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  createIncident(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = CreateIncidentSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.createIncident(
      {
        severity: parsed.data.severity,
        source: parsed.data.source,
        title: parsed.data.title,
        ...(parsed.data.details ? { details: parsed.data.details } : {}),
      },
      req.principal!.userId,
      req.ip,
    );
  }

  @Patch('monitoring/incidents/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('edit')
  updateIncident(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = UpdateIncidentSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.updateIncidentStatus(id, parsed.data.status, req.principal!.userId, req.ip);
  }

  @Patch('seo/tools/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  updateToolSeo(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = UpdateToolSeoSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.updateToolSeo(id, compact(parsed.data), req.principal!.userId, req.ip);
  }

  @Get('seo/audit')
  @RequirePermissions('view')
  runSeoAudit() {
    return this.admin.runSeoAudit();
  }

  @Get('seo/audit/runs')
  @RequirePermissions('view')
  async listSeoAuditRuns(@Query('limit') limitRaw?: string) {
    const limit = limitRaw ? Number.parseInt(limitRaw, 10) : 10;
    const runs = await this.admin.listSeoAuditRuns(Number.isFinite(limit) ? limit : 10);
    return { runs };
  }

  @Get('cms/announcements')
  @RequirePermissions('view')
  async listAnnouncements() {
    const announcements = await this.admin.listAnnouncements();
    return { announcements };
  }

  @Post('cms/announcements')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('create')
  createAnnouncement(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = CreateAnnouncementSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.createAnnouncement(parsed.data, req.principal!.userId, req.ip);
  }

  @Patch('cms/announcements/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  updateAnnouncement(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = UpdateAnnouncementSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.updateAnnouncement(id, compact(parsed.data), req.principal!.userId, req.ip);
  }

  @Delete('cms/announcements/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('delete')
  deleteAnnouncement(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.admin.deleteAnnouncement(id, req.principal!.userId, req.ip);
  }

  @Get('monitoring/recipients')
  @RequirePermissions('view')
  async listAlertRecipients() {
    const recipients = await this.admin.listAlertRecipients();
    return { recipients };
  }

  @Post('monitoring/recipients')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  createAlertRecipient(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = CreateAlertRecipientSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.createAlertRecipient(parsed.data, req.principal!.userId, req.ip);
  }

  @Patch('monitoring/recipients/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  updateAlertRecipient(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = UpdateAlertRecipientSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.updateAlertRecipient(id, compact(parsed.data), req.principal!.userId, req.ip);
  }

  @Delete('monitoring/recipients/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  deleteAlertRecipient(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.admin.deleteAlertRecipient(id, req.principal!.userId, req.ip);
  }

  @Post('monitoring/recipients/:id/test')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  async testAlertRecipient(@Param('id') id: string) {
    const recipient = await this.prisma.alertRecipient.findUnique({ where: { id } });
    if (!recipient) {
      throw new BadRequestException('Alert recipient not found.');
    }
    try {
      const sent = await this.email.send({
        to: recipient.email,
        subject: 'Tool Sphere Monitoring — Test Alert',
        html: `<p>Hello ${recipient.name},</p><p>This is a test monitoring alert from Tool Sphere Admin.</p>`,
        text: `Hello ${recipient.name}, this is a test monitoring alert from Tool Sphere Admin.`,
      });
      await this.prisma.deliveryLog.create({
        data: {
          channel: 'ALERT',
          recipient: recipient.email,
          subject: 'Tool Sphere Monitoring — Test Alert',
          status: 'SENT',
        },
      });
      return { ok: true, messageId: sent.messageId };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Alert delivery failed';
      await this.prisma.deliveryLog.create({
        data: {
          channel: 'ALERT',
          recipient: recipient.email,
          subject: 'Tool Sphere Monitoring — Test Alert',
          status: 'FAILED',
          error: errorMsg,
        },
      });
      return { ok: false, error: errorMsg };
    }
  }

  @Get('monitoring/delivery-logs')
  @RequirePermissions('view')
  async listDeliveryLogs(@Query('limit') limitRaw?: string) {
    const limit = limitRaw ? Number.parseInt(limitRaw, 10) : 20;
    const logs = await this.admin.listDeliveryLogs(Number.isFinite(limit) ? limit : 20);
    return { logs };
  }

  @Get('ai/knowledge')
  @RequirePermissions('view')
  async listAiKnowledge() {
    const items = await this.admin.listAiKnowledge();
    return { items };
  }

  @Post('ai/knowledge')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('create')
  createAiKnowledge(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = CreateAiKnowledgeSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.createAiKnowledge(parsed.data, req.principal!.userId, req.ip);
  }

  @Post('ai/knowledge/:id/approve')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('approve')
  approveAiKnowledge(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.admin.setAiKnowledgeStatus(id, 'APPROVED', req.principal!.userId, req.ip);
  }

  @Post('ai/knowledge/:id/archive')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('edit')
  archiveAiKnowledge(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.admin.setAiKnowledgeStatus(id, 'ARCHIVED', req.principal!.userId, req.ip);
  }

  @Delete('ai/knowledge/:id')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('delete')
  deleteAiKnowledge(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.admin.deleteAiKnowledge(id, req.principal!.userId, req.ip);
  }

  @Get('ai/overview')
  @RequirePermissions('view')
  aiOverview() {
    return this.admin.getAiOperationsOverview();
  }

  @Post('ai/grant-credits')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'BILLING_MANAGER')
  @RequirePermissions('configure')
  grantCredits(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = GrantCreditsSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.admin.grantWorkspaceCredits(
      parsed.data.email,
      parsed.data.amount,
      parsed.data.reason,
      req.principal!.userId,
      req.ip,
    );
  }
}
