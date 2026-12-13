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

  @Get('telegram/status')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  async getTelegramStatus() {
    const token =
      (await this.settings.getDecryptedSecret('TELEGRAM_ADMIN_BOT_TOKEN').catch(() => null)) ??
      process.env.TELEGRAM_ADMIN_BOT_TOKEN?.trim() ??
      null;
    const hasWebhookSecret = Boolean(process.env.TELEGRAM_WEBHOOK_SECRET?.trim());
    if (!token) {
      return {
        hasBotToken: false,
        botUsername: '',
        hasWebhookSecret,
        webhookUrl: null,
        pendingUpdateCount: 0,
        lastErrorMessage: null,
        connected: false,
      };
    }

    try {
      const [meRes, hookRes] = await Promise.all([
        fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/getMe`, {
          signal: AbortSignal.timeout(5000),
        }),
        fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/getWebhookInfo`, {
          signal: AbortSignal.timeout(5000),
        }),
      ]);
      const me = (await meRes.json().catch(() => ({}))) as {
        ok?: boolean;
        result?: { username?: string };
      };
      const hook = (await hookRes.json().catch(() => ({}))) as {
        ok?: boolean;
        result?: { url?: string; pending_update_count?: number; last_error_message?: string };
      };
      const webhookUrl = hook.result?.url?.trim() || null;
      return {
        hasBotToken: true,
        botUsername: me.result?.username ?? '',
        hasWebhookSecret,
        webhookUrl,
        pendingUpdateCount: hook.result?.pending_update_count ?? 0,
        lastErrorMessage: hook.result?.last_error_message ?? null,
        connected: Boolean(me.ok && webhookUrl),
      };
    } catch (err) {
      return {
        hasBotToken: true,
        botUsername: '',
        hasWebhookSecret,
        webhookUrl: null,
        pendingUpdateCount: 0,
        lastErrorMessage: err instanceof Error ? err.message : 'Unable to reach Telegram API.',
        connected: false,
      };
    }
  }

  @Post('telegram/register-webhook')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  async registerTelegramWebhook(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = z.object({ apiBaseUrl: z.string().trim().url().max(300) }).safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('Provide a valid public HTTPS API base URL.');
    }
    const token =
      (await this.settings.getDecryptedSecret('TELEGRAM_ADMIN_BOT_TOKEN').catch(() => null)) ??
      process.env.TELEGRAM_ADMIN_BOT_TOKEN?.trim() ??
      null;
    if (!token) {
      throw new BadRequestException('Save TELEGRAM_ADMIN_BOT_TOKEN in the Vault first.');
    }
    const base = parsed.data.apiBaseUrl.replace(/\/$/, '');
    const webhookUrl = `${base}/api/v1/webhooks/telegram`;
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        url: webhookUrl,
        ...(secret ? { secret_token: secret } : {}),
      }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
    if (!res.ok || !data.ok) {
      throw new BadRequestException(data.description || 'Telegram setWebhook failed.');
    }
    await this.prisma.auditLog.create({
      data: {
        actorId: req.principal?.userId ?? null,
        action: 'settings.telegram.webhook_registered',
        entityType: 'system_settings',
        entityId: 'telegram',
        metadataJson: { webhookUrl },
      },
    });
    return { ok: true, webhookUrl, status: await this.getTelegramStatus() };
  }

  @Get('storage/policy')
  @RequirePermissions('view')
  async getStoragePolicy() {
    const allowedTargets = [
      'S3_R2',
      'AWS_S3',
      'CLOUDINARY',
      'GCS',
      'BACKBLAZE_B2',
      'DIGITALOCEAN_SPACES',
      'AZURE_BLOB',
      'UPLOADTHING',
      'VPS_LOCAL',
      'DB_INLINE',
    ] as const;
    type StorageTarget = (typeof allowedTargets)[number];
    const row = await this.prisma.systemVariable.findUnique({
      where: { key: 'FILE_STORAGE_POLICY' },
    });
    const defaults = {
      target: 'S3_R2' as StorageTarget,
      endpoint: '',
      bucket: '',
      region: 'auto',
      folder: 'toolsphere',
      publicBaseUrl: '',
      vpsLocalPath: '/var/lib/toolsphere/uploads',
      retentionHours: 48,
    };
    if (!row?.value) return defaults;
    try {
      const parsed = JSON.parse(row.value) as Partial<typeof defaults>;
      const target = allowedTargets.includes(parsed.target as StorageTarget)
        ? (parsed.target as StorageTarget)
        : 'S3_R2';
      return {
        target,
        endpoint: parsed.endpoint?.trim() || '',
        bucket: parsed.bucket?.trim() || '',
        region: parsed.region?.trim() || defaults.region,
        folder: parsed.folder?.trim() || defaults.folder,
        publicBaseUrl: parsed.publicBaseUrl?.trim() || '',
        vpsLocalPath: parsed.vpsLocalPath?.trim() || defaults.vpsLocalPath,
        retentionHours: Number(parsed.retentionHours) || defaults.retentionHours,
      };
    } catch {
      return defaults;
    }
  }

  @Put('storage/policy')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  async updateStoragePolicy(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = z
      .object({
        target: z.enum([
          'S3_R2',
          'AWS_S3',
          'CLOUDINARY',
          'GCS',
          'BACKBLAZE_B2',
          'DIGITALOCEAN_SPACES',
          'AZURE_BLOB',
          'UPLOADTHING',
          'VPS_LOCAL',
          'DB_INLINE',
        ]),
        endpoint: z.string().trim().max(300).optional().default(''),
        bucket: z.string().trim().max(120).optional().default(''),
        region: z.string().trim().max(64).optional().default('auto'),
        folder: z.string().trim().max(120).optional().default('toolsphere'),
        publicBaseUrl: z.string().trim().max(300).optional().default(''),
        vpsLocalPath: z.string().trim().max(260).optional().default('/var/lib/toolsphere/uploads'),
        retentionHours: z.number().int().min(1).max(720).default(48),
      })
      .safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }
    await this.prisma.systemVariable.upsert({
      where: { key: 'FILE_STORAGE_POLICY' },
      create: {
        key: 'FILE_STORAGE_POLICY',
        value: JSON.stringify(parsed.data),
        valueType: 'JSON',
        category: 'STORAGE',
        description: 'Document storage destination and retention cleanup policy',
        isPublic: false,
        updatedByAdmin: req.principal?.userId ?? null,
      },
      update: {
        value: JSON.stringify(parsed.data),
        updatedByAdmin: req.principal?.userId ?? null,
      },
    });
    await this.prisma.auditLog.create({
      data: {
        actorId: req.principal?.userId ?? null,
        action: 'settings.storage_policy.updated',
        entityType: 'system_variables',
        entityId: 'FILE_STORAGE_POLICY',
        metadataJson: parsed.data,
      },
    });
    return parsed.data;
  }
}
