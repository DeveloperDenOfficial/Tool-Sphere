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
import { z } from 'zod';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import {
  AdminAuthGuard,
  type AuthenticatedRequest,
  RequirePermissions,
  RequireRoles,
} from '../identity/auth.guard.js';
import {
  AiGovVariantSchema,
  BrandingConfigSchema,
  EmailConfigSchema,
  LanguagesConfigSchema,
  PlatformVariablesSchema,
  SeoConfigSchema,
  SystemSettingsService,
  TwoFaPolicySchema,
} from './system-settings.service.js';
import { EmailProvider } from '../notifications/email.provider.js';
import { PrismaService } from '../prisma/prisma.service.js';

const TestEmailSchema = z.object({
  toEmail: z.string().trim().email().max(254),
});

const BrandingAssetUploadSchema = z.object({
  kind: z.enum(['logo', 'favicon']),
  contentType: z.enum(['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/x-icon']),
  sizeBytes: z.number().int().min(1).max(2 * 1024 * 1024),
});

const SetVaultKeySchema = z.object({
  value: z.string().max(4096),
});

@Controller('admin/settings')
@UseGuards(AdminAuthGuard)
export class SystemSettingsController {
  constructor(
    private readonly settings: SystemSettingsService,
    private readonly email: EmailProvider,
    private readonly prisma: PrismaService,
  ) {}

  @Get('variables')
  @RequirePermissions('view')
  getVariables() {
    return this.settings.getVariables();
  }

  @Put('variables')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  updateVariables(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = PlatformVariablesSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.updateVariables(parsed.data, req.principal!.userId, req.ip);
  }

  @Get('vault')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  listVault() {
    return this.settings.listVaultKeys();
  }

  @Put('vault/:key')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  setVaultKey(
    @Param('key') key: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const parsed = SetVaultKeySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.setVaultKey(key, parsed.data.value, req.principal!.userId, req.ip);
  }

  @Delete('vault/:key')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  clearVaultKey(@Param('key') key: string, @Req() req: AuthenticatedRequest) {
    return this.settings.setVaultKey(key, null, req.principal!.userId, req.ip);
  }

  @Post('vault/:key/test')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  testVaultKey(@Param('key') key: string, @Req() req: AuthenticatedRequest) {
    return this.settings.testVaultKey(key, req.principal!.userId, req.ip);
  }

  @Get('seo')
  @RequirePermissions('view')
  getSeoConfig() {
    return this.settings.getSeoConfig();
  }

  @Put('seo')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  updateSeoConfig(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = SeoConfigSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.updateSeoConfig(parsed.data, req.principal!.userId, req.ip);
  }

  @Get('branding')
  @RequirePermissions('view')
  getBrandingConfig() {
    return this.settings.getBrandingState();
  }

  @Put('branding')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  updateBrandingConfig(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = BrandingConfigSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.updateBrandingConfig(parsed.data, req.principal!.userId, req.ip);
  }

  @Put('branding/draft')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  saveBrandingDraft(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = BrandingConfigSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.saveBrandingDraft(parsed.data, req.principal!.userId, req.ip);
  }

  @Post('branding/publish')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  publishBranding(@Req() req: AuthenticatedRequest) {
    return this.settings.publishBranding(req.principal!.userId, req.ip);
  }

  @Post('branding/rollback')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  rollbackBranding(@Req() req: AuthenticatedRequest) {
    return this.settings.rollbackBranding(req.principal!.userId, req.ip);
  }

  @Post('branding/asset')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  async createBrandingAssetUpload(@Body() body: unknown) {
    const parsed = BrandingAssetUploadSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const r2 = await this.settings.getR2ConfigStatus();
    if (!r2.configured || !r2.endpoint || !r2.bucket || !r2.accessKeyId || !r2.secretAccessKey) {
      throw new BadRequestException('Configure R2 storage credentials in the API Keys Vault before uploading branding assets.');
    }
    const extMap: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/webp': 'webp',
      'image/svg+xml': 'svg',
      'image/x-icon': 'ico',
    };
    const key = `branding/${parsed.data.kind}-${randomUUID()}.${extMap[parsed.data.contentType] ?? 'png'}`;
    const client = new S3Client({
      region: 'auto',
      endpoint: r2.endpoint,
      credentials: { accessKeyId: r2.accessKeyId, secretAccessKey: r2.secretAccessKey },
    });
    const uploadUrl = await getSignedUrl(
      client,
      new PutObjectCommand({
        Bucket: r2.bucket,
        Key: key,
        ContentType: parsed.data.contentType,
        ContentLength: parsed.data.sizeBytes,
      }),
      { expiresIn: 300 },
    );
    return { uploadUrl, key, expiresInSeconds: 300 };
  }

  @Get('ai-governance')
  @RequirePermissions('view')
  getAiGovernance() {
    return this.settings.getAiGovernance();
  }

  @Put('ai-governance/draft')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  saveAiGovernanceDraft(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = AiGovVariantSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.saveAiGovernanceDraft(parsed.data, req.principal!.userId, req.ip);
  }

  @Post('ai-governance/publish')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  publishAiGovernance(@Req() req: AuthenticatedRequest) {
    return this.settings.publishAiGovernance(req.principal!.userId, req.ip);
  }

  @Post('ai-governance/rollback')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  rollbackAiGovernance(@Req() req: AuthenticatedRequest) {
    return this.settings.rollbackAiGovernance(req.principal!.userId, req.ip);
  }

  @Get('email')
  @RequirePermissions('view')
  getEmailConfig() {
    return this.settings.getEmailConfig();
  }

  @Put('email')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  updateEmailConfig(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = EmailConfigSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.updateEmailConfig(parsed.data, req.principal!.userId, req.ip);
  }

  @Post('email/test')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  async sendTestEmail(@Body() body: unknown) {
    const parsed = TestEmailSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const cfg = await this.settings.getEmailConfig();
    if (cfg.provider === 'smtp') {
      const errorMsg = 'SMTP transport is not installed in this deployment; switch provider to Resend and configure RESEND_API_KEY in Vault.';
      await this.prisma.deliveryLog.create({
        data: {
          channel: 'EMAIL',
          recipient: parsed.data.toEmail,
          subject: 'Tool Sphere Admin — Test Email',
          status: 'FAILED',
          error: errorMsg,
        },
      });
      return { ok: false, error: errorMsg };
    }
    try {
      const sent = await this.email.send({
        to: parsed.data.toEmail,
        subject: 'Tool Sphere Admin — Test Email',
        html: '<p>Your Tool Sphere email configuration is working correctly.</p>',
        text: 'Your Tool Sphere email configuration is working correctly.',
      });
      await this.prisma.deliveryLog.create({
        data: { channel: 'EMAIL', recipient: parsed.data.toEmail, subject: 'Tool Sphere Admin — Test Email', status: 'SENT' },
      });
      return { ok: true, messageId: sent.messageId };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Email delivery failed';
      await this.prisma.deliveryLog.create({
        data: {
          channel: 'EMAIL',
          recipient: parsed.data.toEmail,
          subject: 'Tool Sphere Admin — Test Email',
          status: 'FAILED',
          error: errorMsg,
        },
      });
      return { ok: false, error: errorMsg };
    }
  }

  @Get('languages')
  @RequirePermissions('view')
  getLanguagesConfig() {
    return this.settings.getLanguagesConfig();
  }

  @Put('languages')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  updateLanguagesConfig(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = LanguagesConfigSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.updateLanguagesConfig(parsed.data, req.principal!.userId, req.ip);
  }

  @Get('security/2fa-policy')
  @RequirePermissions('view')
  getTwoFaPolicy() {
    return this.settings.getTwoFaPolicy();
  }

  @Put('security/2fa-policy')
  @RequireRoles('SUPER_ADMIN')
  @RequirePermissions('configure')
  updateTwoFaPolicy(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = TwoFaPolicySchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.settings.updateTwoFaPolicy(parsed.data, req.principal!.userId, req.ip);
  }
}
