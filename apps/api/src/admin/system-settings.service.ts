import { DeleteObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { BadRequestException, Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const VARS_CMS_SLUG = '__system_variables__';
const VAULT_CMS_SLUG = '__api_keys_vault__';
const SEO_CMS_SLUG = '__seo_config__';
const BRANDING_CMS_SLUG = '__branding_config__';
const AI_GOV_CMS_SLUG = '__ai_governance__';
const EMAIL_CMS_SLUG = '__email_config__';
const LANGUAGES_CMS_SLUG = '__languages_config__';
const TWOFA_POLICY_CMS_SLUG = '__2fa_policy__';

export const EmailConfigSchema = z.object({
  provider: z.enum(['resend', 'smtp']).default('resend'),
  fromName: z.string().trim().min(2).max(80),
  fromEmail: z.string().trim().email().max(120),
  replyTo: z.string().trim().email().max(120).optional().or(z.literal('')),
});
export type EmailConfig = z.infer<typeof EmailConfigSchema>;
export const DEFAULT_EMAIL_CONFIG: EmailConfig = {
  provider: 'resend',
  fromName: 'Tool Sphere',
  fromEmail: 'no-reply@toolsphere.app',
  replyTo: '',
};

export const LanguagesConfigSchema = z.object({
  defaultLocale: z.enum(['en', 'es', 'fr', 'de', 'hi']).default('en'),
  enabledLocales: z.array(z.enum(['en', 'es', 'fr', 'de', 'hi'])).min(1),
  allowUserSwitch: z.boolean().default(true),
});
export type LanguagesConfig = z.infer<typeof LanguagesConfigSchema>;
export const DEFAULT_LANGUAGES_CONFIG: LanguagesConfig = {
  defaultLocale: 'en',
  enabledLocales: ['en', 'es', 'fr', 'de', 'hi'],
  allowUserSwitch: true,
};

export const TwoFaPolicySchema = z.object({
  enforceForAllAdmins: z.boolean().default(true),
  requireRecoveryCodes: z.boolean().default(true),
  maxSessionHours: z.number().int().min(1).max(72).default(8),
});
export type TwoFaPolicy = z.infer<typeof TwoFaPolicySchema>;
export const DEFAULT_TWOFA_POLICY: TwoFaPolicy = {
  enforceForAllAdmins: true,
  requireRecoveryCodes: true,
  maxSessionHours: 8,
};

export const AiGovVariantSchema = z.object({
  defaultModel: z.string().trim().min(3).max(80),
  systemPreamble: z.string().trim().max(2000),
  maxPromptChars: z.number().int().min(500).max(32000),
});

export type AiGovVariant = z.infer<typeof AiGovVariantSchema>;

export interface AiGovernanceState {
  readonly draft: AiGovVariant;
  readonly published: AiGovVariant;
  readonly previousPublished: AiGovVariant | null;
  readonly updatedAt: string | null;
}

export const DEFAULT_AI_GOV_VARIANT: AiGovVariant = {
  defaultModel: 'gemini-2.5-flash',
  systemPreamble: 'You are a concise, accurate utility assistant inside Tool Sphere. Return clean output without filler.',
  maxPromptChars: 16000,
};

export const BrandingConfigSchema = z.object({
  brandName: z.string().trim().min(2).max(60),
  tagline: z.string().trim().max(120),
  logoMarkText: z.string().trim().min(1).max(4),
  logoUrl: z.string().trim().max(500).optional().default(''),
  faviconUrl: z.string().trim().max(500).optional().default(''),
  accentHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  footerNote: z.string().trim().max(240),
  showPricingLink: z.boolean(),
  showDashboardLink: z.boolean(),
});

export type BrandingConfig = z.infer<typeof BrandingConfigSchema>;

export interface BrandingState {
  readonly draft: BrandingConfig;
  readonly published: BrandingConfig;
  readonly previousPublished: BrandingConfig | null;
  readonly updatedAt: string | null;
}

export const DEFAULT_BRANDING_CONFIG: BrandingConfig = {
  brandName: 'Tool Sphere',
  tagline: 'Precision Online Utilities',
  logoMarkText: 'TS',
  logoUrl: '',
  faviconUrl: '',
  accentHex: '#2563EB',
  footerNote: 'Private, browser-first tools built for speed and clarity.',
  showPricingLink: true,
  showDashboardLink: true,
};

export const SeoConfigSchema = z.object({
  siteTitleDefault: z.string().trim().min(3).max(80),
  titleTemplate: z.string().trim().min(2).max(60),
  metaDescription: z.string().trim().min(10).max(200),
  canonicalDomain: z.string().trim().url().max(200),
  ogImageUrl: z.string().trim().max(300),
  twitterHandle: z.string().trim().max(40),
  googleSiteVerification: z.string().trim().max(120),
  bingSiteVerification: z.string().trim().max(120),
  robotsAllowIndexing: z.boolean(),
  robotsExtraDisallow: z.string().trim().max(500),
  enableStructuredData: z.boolean(),
});

export type SeoConfig = z.infer<typeof SeoConfigSchema>;

export const DEFAULT_SEO_CONFIG: SeoConfig = {
  siteTitleDefault: 'Tool Sphere — Precision Online Utilities',
  titleTemplate: '%s · Tool Sphere',
  metaDescription:
    'Fast, private, browser-first developer, PDF, image, text, calculator, and SEO utilities.',
  canonicalDomain: 'https://toolsphere.app',
  ogImageUrl: '',
  twitterHandle: '@toolsphere',
  googleSiteVerification: '',
  bingSiteVerification: '',
  robotsAllowIndexing: true,
  robotsExtraDisallow: '/dashboard\n/auth\n/api/',
  enableStructuredData: true,
};

export const VAULT_KEY_DEFS = [
  { key: 'GEMINI_API_KEY', group: 'AI Providers', label: 'Gemini API Key', envFallback: true },
  { key: 'RAPIDROUTER_API_KEY', group: 'Translation Engine', label: 'RapidRouter API Key (gemma-4-31b-it:free)', envFallback: true },
  { key: 'DEEPL_API_KEY', group: 'Translation Engine', label: 'DeepL API Key (Free / Pro)', envFallback: true },
  { key: 'GOOGLE_TRANSLATE_API_KEY', group: 'Translation Engine', label: 'Google Cloud Translation API Key', envFallback: true },
  { key: 'PADDLE_API_KEY', group: 'Billing (Paddle)', label: 'Paddle API Key', envFallback: true },
  { key: 'PADDLE_WEBHOOK_SECRET', group: 'Billing (Paddle)', label: 'Paddle Webhook Secret', envFallback: true },
  { key: 'TURNSTILE_SECRET_KEY', group: 'Security', label: 'Cloudflare Turnstile Secret Key', envFallback: true },
  { key: 'TURNSTILE_SITE_KEY', group: 'Security', label: 'Cloudflare Turnstile Site Key', envFallback: true },
  { key: 'R2_ENDPOINT', group: 'Object Storage (R2)', label: 'R2 Endpoint URL', envFallback: true },
  { key: 'R2_BUCKET', group: 'Object Storage (R2)', label: 'R2 Bucket Name', envFallback: true },
  { key: 'R2_ACCESS_KEY_ID', group: 'Object Storage (R2)', label: 'R2 Access Key ID', envFallback: true },
  { key: 'R2_SECRET_ACCESS_KEY', group: 'Object Storage (R2)', label: 'R2 Secret Access Key', envFallback: true },
  { key: 'CLOUDINARY_CLOUD_NAME', group: 'Cloudinary', label: 'Cloudinary Cloud Name', envFallback: true },
  { key: 'CLOUDINARY_API_KEY', group: 'Cloudinary', label: 'Cloudinary API Key', envFallback: true },
  { key: 'CLOUDINARY_API_SECRET', group: 'Cloudinary', label: 'Cloudinary API Secret', envFallback: true },
  { key: 'AWS_S3_ACCESS_KEY_ID', group: 'Amazon S3', label: 'AWS S3 Access Key ID', envFallback: true },
  { key: 'AWS_S3_SECRET_ACCESS_KEY', group: 'Amazon S3', label: 'AWS S3 Secret Access Key', envFallback: true },
  { key: 'B2_ACCESS_KEY_ID', group: 'Backblaze B2', label: 'Backblaze B2 Key ID', envFallback: true },
  { key: 'B2_SECRET_ACCESS_KEY', group: 'Backblaze B2', label: 'Backblaze B2 Application Key', envFallback: true },
  { key: 'DO_SPACES_KEY', group: 'DigitalOcean Spaces', label: 'DO Spaces Access Key', envFallback: true },
  { key: 'DO_SPACES_SECRET', group: 'DigitalOcean Spaces', label: 'DO Spaces Secret Key', envFallback: true },
  { key: 'AZURE_STORAGE_CONNECTION_STRING', group: 'Azure Blob', label: 'Azure Storage Connection String', envFallback: true },
  { key: 'UPLOADTHING_TOKEN', group: 'UploadThing', label: 'UploadThing Token', envFallback: true },
  { key: 'RESEND_API_KEY', group: 'Email', label: 'Resend API Key', envFallback: true },
  { key: 'SMTP_PASSWORD', group: 'Email', label: 'SMTP Password', envFallback: true },
  { key: 'TELEGRAM_ADMIN_BOT_TOKEN', group: 'Telegram Bot', label: 'Telegram Bot Token', envFallback: true },
] as const;

export const ALLOWED_VAULT_KEYS = new Set<string>(VAULT_KEY_DEFS.map((d) => d.key));

export const PlatformVariablesSchema = z.object({
  siteName: z.string().trim().min(2).max(60),
  supportEmail: z.string().trim().email().max(120),
  maintenanceMode: z.boolean(),
  maintenanceMessage: z.string().trim().max(240),
  allowRegistrations: z.boolean(),
  announcementEnabled: z.boolean(),
  announcementText: z.string().trim().max(200),
  freeMaxUploadMb: z.number().int().min(1).max(200),
  proMaxUploadMb: z.number().int().min(1).max(1000),
  defaultFreeDailyRuns: z.number().int().min(1).max(10000),
  enableAiTools: z.boolean(),
  enablePdfTools: z.boolean(),
  enableImageTools: z.boolean(),
  enablePricingPage: z.boolean(),
});

export type PlatformVariables = z.infer<typeof PlatformVariablesSchema>;

export const DEFAULT_PLATFORM_VARIABLES: PlatformVariables = {
  siteName: 'Tool Sphere',
  supportEmail: 'support@toolsphere.app',
  maintenanceMode: false,
  maintenanceMessage: 'We are performing brief maintenance. Back shortly.',
  allowRegistrations: true,
  announcementEnabled: false,
  announcementText: '',
  freeMaxUploadMb: 25,
  proMaxUploadMb: 100,
  defaultFreeDailyRuns: 50,
  enableAiTools: true,
  enablePdfTools: true,
  enableImageTools: true,
  enablePricingPage: true,
};

interface EncryptedEntry {
  iv: string;
  tag: string;
  data: string;
  tail: string;
  updatedAt: string;
}

@Injectable()
export class SystemSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private getEncryptionKey(): Buffer | null {
    const raw = process.env.SETTINGS_ENCRYPTION_KEY ?? process.env.TOTP_ENCRYPTION_KEY;
    if (!raw || raw.trim().length < 16) return null;
    return createHash('sha256').update(raw.trim()).digest();
  }

  private encryptSecret(value: string, key: Buffer): EncryptedEntry {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const enc = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    const tail = value.length > 4 ? value.slice(-4) : '****';
    return {
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      data: enc.toString('base64'),
      tail,
      updatedAt: new Date().toISOString(),
    };
  }

  async getVariables(): Promise<PlatformVariables> {
    const row = await this.prisma.cmsPage.findUnique({
      where: { slug: VARS_CMS_SLUG },
      select: { bodyMd: true },
    });
    if (!row?.bodyMd) return DEFAULT_PLATFORM_VARIABLES;
    try {
      const parsed = PlatformVariablesSchema.safeParse(JSON.parse(row.bodyMd));
      return parsed.success ? parsed.data : DEFAULT_PLATFORM_VARIABLES;
    } catch {
      return DEFAULT_PLATFORM_VARIABLES;
    }
  }

  async updateVariables(input: PlatformVariables, actorId: string, ipAddress?: string) {
    const saved = await this.prisma.cmsPage.upsert({
      where: { slug: VARS_CMS_SLUG },
      create: {
        slug: VARS_CMS_SLUG,
        title: 'Platform Variables',
        bodyMd: JSON.stringify(input),
        status: 'PUBLISHED',
      },
      update: {
        bodyMd: JSON.stringify(input),
        status: 'PUBLISHED',
      },
    });

    await this.audit.record({
      actorId,
      action: 'settings.variables.updated',
      entityType: 'cms_page',
      entityId: saved.id,
      ...(ipAddress ? { ipAddress } : {}),
    });

    return input;
  }

  async getSeoConfig(): Promise<SeoConfig> {
    const row = await this.prisma.cmsPage.findUnique({
      where: { slug: SEO_CMS_SLUG },
      select: { bodyMd: true },
    });
    if (!row?.bodyMd) return DEFAULT_SEO_CONFIG;
    try {
      const parsed = SeoConfigSchema.safeParse(JSON.parse(row.bodyMd));
      return parsed.success ? parsed.data : DEFAULT_SEO_CONFIG;
    } catch {
      return DEFAULT_SEO_CONFIG;
    }
  }

  async updateSeoConfig(input: SeoConfig, actorId: string, ipAddress?: string): Promise<SeoConfig> {
    const saved = await this.prisma.cmsPage.upsert({
      where: { slug: SEO_CMS_SLUG },
      create: {
        slug: SEO_CMS_SLUG,
        title: 'Global SEO Configuration',
        bodyMd: JSON.stringify(input),
        status: 'PUBLISHED',
      },
      update: {
        bodyMd: JSON.stringify(input),
        status: 'PUBLISHED',
      },
    });

    await this.audit.record({
      actorId,
      action: 'settings.seo.updated',
      entityType: 'cms_page',
      entityId: saved.id,
      ...(ipAddress ? { ipAddress } : {}),
    });

    return input;
  }

  private async loadVaultMap(): Promise<Record<string, EncryptedEntry>> {
    const row = await this.prisma.cmsPage.findUnique({
      where: { slug: VAULT_CMS_SLUG },
      select: { bodyMd: true },
    });
    if (!row?.bodyMd) return {};
    try {
      return JSON.parse(row.bodyMd) as Record<string, EncryptedEntry>;
    } catch {
      return {};
    }
  }

  async listVaultKeys() {
    const encryptionReady = Boolean(this.getEncryptionKey());
    const stored = await this.loadVaultMap();

    const keys = VAULT_KEY_DEFS.map((def) => {
      const entry = stored[def.key];
      const envVal = process.env[def.key];
      const hasEnv = Boolean(envVal && envVal.trim().length > 0);
      return {
        key: def.key,
        group: def.group,
        label: def.label,
        source: entry ? 'vault' : hasEnv ? 'env' : 'unset',
        configured: Boolean(entry || hasEnv),
        masked: entry ? `••••••••${entry.tail}` : hasEnv ? 'Configured via env' : null,
        updatedAt: entry?.updatedAt ?? null,
      };
    });

    return { encryptionReady, keys };
  }

  async setVaultKey(keyName: string, rawValue: string | null, actorId: string, ipAddress?: string) {
    if (!ALLOWED_VAULT_KEYS.has(keyName)) {
      throw new BadRequestException(`Unsupported vault key: ${keyName}`);
    }
    const stored = await this.loadVaultMap();

    if (rawValue === null || rawValue.trim() === '') {
      delete stored[keyName];
    } else {
      const masterKey = this.getEncryptionKey();
      if (!masterKey) {
        throw new BadRequestException(
          'Set SETTINGS_ENCRYPTION_KEY (or TOTP_ENCRYPTION_KEY) in the API environment to encrypt vault secrets.',
        );
      }
      stored[keyName] = this.encryptSecret(rawValue.trim(), masterKey);
    }

    const saved = await this.prisma.cmsPage.upsert({
      where: { slug: VAULT_CMS_SLUG },
      create: {
        slug: VAULT_CMS_SLUG,
        title: 'Encrypted API Keys Vault',
        bodyMd: JSON.stringify(stored),
        status: 'PUBLISHED',
      },
      update: {
        bodyMd: JSON.stringify(stored),
        status: 'PUBLISHED',
      },
    });

    await this.audit.record({
      actorId,
      action: rawValue ? 'settings.vault_key.updated' : 'settings.vault_key.cleared',
      entityType: 'vault_key',
      entityId: keyName,
      metadata: { cmsPageId: saved.id },
      ...(ipAddress ? { ipAddress } : {}),
    });

    return this.listVaultKeys();
  }

  async getR2ConfigStatus(): Promise<{
    readonly configured: boolean;
    readonly endpoint: string | null;
    readonly bucket: string | null;
    readonly accessKeyId: string | null;
    readonly secretAccessKey: string | null;
  }> {
    const [vaultEndpoint, vaultBucket, vaultAccess, vaultSecret] = await Promise.all([
      this.getDecryptedSecret('R2_ENDPOINT'),
      this.getDecryptedSecret('R2_BUCKET'),
      this.getDecryptedSecret('R2_ACCESS_KEY_ID'),
      this.getDecryptedSecret('R2_SECRET_ACCESS_KEY'),
    ]);
    const accountId = process.env.R2_ACCOUNT_ID?.trim();
    const endpoint =
      vaultEndpoint?.trim() || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : null);
    const bucket = vaultBucket?.trim() || process.env.R2_BUCKET_NAME?.trim() || null;
    const accessKeyId = vaultAccess?.trim() || null;
    const secretAccessKey = vaultSecret?.trim() || null;
    return {
      configured: Boolean(endpoint && bucket && accessKeyId && secretAccessKey),
      endpoint,
      bucket,
      accessKeyId,
      secretAccessKey,
    };
  }

  async getDecryptedSecret(keyName: string): Promise<string | null> {
    const stored = await this.loadVaultMap();
    const entry = stored[keyName];
    if (!entry) return process.env[keyName]?.trim() || null;
    const masterKey = this.getEncryptionKey();
    if (!masterKey) return process.env[keyName]?.trim() || null;
    try {
      const decipher = createDecipheriv(
        'aes-256-gcm',
        masterKey,
        Buffer.from(entry.iv, 'base64'),
      );
      decipher.setAuthTag(Buffer.from(entry.tag, 'base64'));
      const dec = Buffer.concat([
        decipher.update(Buffer.from(entry.data, 'base64')),
        decipher.final(),
      ]);
      return dec.toString('utf8');
    } catch {
      return process.env[keyName]?.trim() || null;
    }
  }

  async getBrandingState(): Promise<BrandingState> {
    const row = await this.prisma.cmsPage.findUnique({ where: { slug: BRANDING_CMS_SLUG } });
    const fallback: BrandingState = {
      draft: DEFAULT_BRANDING_CONFIG,
      published: DEFAULT_BRANDING_CONFIG,
      previousPublished: null,
      updatedAt: null,
    };
    if (!row) return fallback;
    try {
      const parsed = JSON.parse(row.bodyMd) as Partial<BrandingState>;
      // Support legacy flat BrandingConfig JSON
      const flat = BrandingConfigSchema.safeParse(parsed);
      if (flat.success) {
        return {
          draft: flat.data,
          published: flat.data,
          previousPublished: null,
          updatedAt: row.updatedAt.toISOString(),
        };
      }
      const draftRes = BrandingConfigSchema.safeParse(parsed.draft);
      const pubRes = BrandingConfigSchema.safeParse(parsed.published);
      const prevRes = parsed.previousPublished ? BrandingConfigSchema.safeParse(parsed.previousPublished) : null;
      return {
        draft: draftRes.success ? draftRes.data : DEFAULT_BRANDING_CONFIG,
        published: pubRes.success ? pubRes.data : DEFAULT_BRANDING_CONFIG,
        previousPublished: prevRes?.success ? prevRes.data : null,
        updatedAt: row.updatedAt.toISOString(),
      };
    } catch {
      return fallback;
    }
  }

  async getBrandingConfig(): Promise<BrandingConfig> {
    const state = await this.getBrandingState();
    return state.published;
  }

  async saveBrandingDraft(
    draft: BrandingConfig,
    actorId: string,
    ipAddress?: string,
  ): Promise<BrandingState> {
    const current = await this.getBrandingState();
    const next: BrandingState = { ...current, draft };
    const saved = await this.prisma.cmsPage.upsert({
      where: { slug: BRANDING_CMS_SLUG },
      create: { slug: BRANDING_CMS_SLUG, title: 'Branding Studio Configuration', bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
      update: { bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
    });
    await this.audit.record({
      actorId,
      action: 'settings.branding_draft_saved',
      entityType: 'system_settings',
      entityId: saved.id,
      ...(ipAddress ? { ipAddress } : {}),
    });
    return this.getBrandingState();
  }

  async publishBranding(actorId: string, ipAddress?: string): Promise<BrandingState> {
    const current = await this.getBrandingState();
    const next: BrandingState = {
      draft: current.draft,
      published: current.draft,
      previousPublished: current.published,
      updatedAt: new Date().toISOString(),
    };
    const saved = await this.prisma.cmsPage.upsert({
      where: { slug: BRANDING_CMS_SLUG },
      create: { slug: BRANDING_CMS_SLUG, title: 'Branding Studio Configuration', bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
      update: { bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
    });
    await this.audit.record({
      actorId,
      action: 'settings.branding_published',
      entityType: 'system_settings',
      entityId: saved.id,
      metadata: { brandName: next.published.brandName },
      ...(ipAddress ? { ipAddress } : {}),
    });
    return this.getBrandingState();
  }

  async rollbackBranding(actorId: string, ipAddress?: string): Promise<BrandingState> {
    const current = await this.getBrandingState();
    if (!current.previousPublished) {
      throw new BadRequestException('No previous published branding configuration to roll back to.');
    }
    const next: BrandingState = {
      draft: current.previousPublished,
      published: current.previousPublished,
      previousPublished: current.published,
      updatedAt: new Date().toISOString(),
    };
    const saved = await this.prisma.cmsPage.upsert({
      where: { slug: BRANDING_CMS_SLUG },
      create: { slug: BRANDING_CMS_SLUG, title: 'Branding Studio Configuration', bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
      update: { bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
    });
    await this.audit.record({
      actorId,
      action: 'settings.branding_rolled_back',
      entityType: 'system_settings',
      entityId: saved.id,
      ...(ipAddress ? { ipAddress } : {}),
    });
    return this.getBrandingState();
  }

  async updateBrandingConfig(
    next: BrandingConfig,
    actorId: string,
    ipAddress?: string,
  ): Promise<BrandingConfig> {
    const current = await this.getBrandingState();
    const state: BrandingState = {
      draft: next,
      published: next,
      previousPublished: current.published,
      updatedAt: new Date().toISOString(),
    };
    const saved = await this.prisma.cmsPage.upsert({
      where: { slug: BRANDING_CMS_SLUG },
      create: {
        slug: BRANDING_CMS_SLUG,
        title: 'Branding Studio Configuration',
        bodyMd: JSON.stringify(state),
        status: 'PUBLISHED',
      },
      update: {
        bodyMd: JSON.stringify(state),
        status: 'PUBLISHED',
      },
    });
    await this.audit.record({
      actorId,
      action: 'settings.branding_updated',
      entityType: 'system_settings',
      entityId: saved.id,
      ...(ipAddress ? { ipAddress } : {}),
    });
    return next;
  }

  async testVaultKey(
    keyName: string,
    actorId: string,
    ipAddress?: string,
  ): Promise<{ readonly ok: boolean; readonly key: string; readonly message: string; readonly latencyMs: number }> {
    if (!ALLOWED_VAULT_KEYS.has(keyName)) {
      throw new BadRequestException(`Unsupported vault key '${keyName}'.`);
    }
    const val = await this.getDecryptedSecret(keyName);
    if (!val) {
      return { ok: false, key: keyName, message: 'Credential is not configured in Vault or environment.', latencyMs: 0 };
    }
    const t0 = Date.now();
    let ok = false;
    let message = 'Connection check failed.';

    try {
      if (keyName === 'GEMINI_API_KEY') {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?pageSize=1&key=${encodeURIComponent(val)}`,
          { signal: AbortSignal.timeout(5000) },
        );
        ok = res.ok;
        message = res.ok ? 'Gemini API reachable and key accepted.' : `Gemini API returned HTTP ${res.status}.`;
      } else if (keyName === 'RESEND_API_KEY') {
        const res = await fetch('https://api.resend.com/domains', {
          headers: { Authorization: `Bearer ${val}` },
          signal: AbortSignal.timeout(5000),
        });
        ok = res.ok;
        message = res.ok ? 'Resend API reachable and key accepted.' : `Resend API returned HTTP ${res.status}.`;
      } else if (keyName === 'PADDLE_API_KEY') {
        const res = await fetch('https://api.paddle.com/prices?per_page=1', {
          headers: { Authorization: `Bearer ${val}` },
          signal: AbortSignal.timeout(5000),
        });
        ok = res.ok;
        message = res.ok ? 'Paddle API reachable and key accepted.' : `Paddle API returned HTTP ${res.status}.`;
      } else if (keyName === 'TURNSTILE_SECRET_KEY') {
        const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ secret: val, response: 'probe-token' }),
          signal: AbortSignal.timeout(5000),
        });
        const json = (await res.json().catch(() => ({}))) as { 'error-codes'?: string[] };
        const codes = json['error-codes'] ?? [];
        ok = res.ok && !codes.includes('invalid-input-secret');
        message = ok ? 'Turnstile secret accepted by Cloudflare.' : `Turnstile check failed (${codes.join(', ') || res.status}).`;
      } else if (keyName.startsWith('CLOUDINARY_')) {
        const [cloudName, apiKey, apiSecret] = await Promise.all([
          this.getDecryptedSecret('CLOUDINARY_CLOUD_NAME'),
          this.getDecryptedSecret('CLOUDINARY_API_KEY'),
          this.getDecryptedSecret('CLOUDINARY_API_SECRET'),
        ]);
        if (!cloudName || !apiKey || !apiSecret) {
          ok = false;
          message = 'All 3 Cloudinary keys (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) must be configured.';
        } else {
          const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
          const res = await fetch(
            `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/ping`,
            {
              headers: { Authorization: `Basic ${auth}` },
              signal: AbortSignal.timeout(5000),
            },
          );
          ok = res.ok;
          message = res.ok
            ? `Cloudinary (${cloudName}) reachable and credentials accepted.`
            : `Cloudinary ping failed (HTTP ${res.status}).`;
        }
      } else if (keyName.startsWith('R2_')) {
        const r2 = await this.getR2ConfigStatus();
        if (!r2.configured || !r2.endpoint || !r2.bucket || !r2.accessKeyId || !r2.secretAccessKey) {
          ok = false;
          message = 'All 4 R2 keys (ENDPOINT/ACCOUNT_ID, BUCKET/BUCKET_NAME, ACCESS_KEY_ID, SECRET_ACCESS_KEY) must be configured.';
        } else {
          const client = new S3Client({
            region: 'auto',
            endpoint: r2.endpoint,
            credentials: { accessKeyId: r2.accessKeyId, secretAccessKey: r2.secretAccessKey },
          });
          const probeKey = `_healthcheck/vault-probe-${randomUUID()}.txt`;
          try {
            await client.send(
              new PutObjectCommand({
                Bucket: r2.bucket,
                Key: probeKey,
                Body: 'toolsphere-r2-probe',
                ContentType: 'text/plain',
              }),
            );
            await client.send(new HeadObjectCommand({ Bucket: r2.bucket, Key: probeKey }));
            ok = true;
            message = `R2 bucket '${r2.bucket}' verified (write, head, cleanup succeeded).`;
          } finally {
            await client.send(new DeleteObjectCommand({ Bucket: r2.bucket, Key: probeKey })).catch(() => undefined);
          }
        }
      } else {
        ok = val.length >= 8;
        message = ok ? 'Secret is present and non-empty.' : 'Secret value looks too short.';
      }
    } catch (err) {
      ok = false;
      message = err instanceof Error ? err.message : 'Network error during provider test.';
    }

    const latencyMs = Date.now() - t0;
    await this.audit.record({
      actorId,
      action: 'settings.vault_key.tested',
      entityType: 'vault_key',
      entityId: keyName,
      metadata: { ok, latencyMs },
      ...(ipAddress ? { ipAddress } : {}),
    });

    return { ok, key: keyName, message, latencyMs };
  }

  async getAiGovernance(): Promise<AiGovernanceState> {
    const row = await this.prisma.cmsPage.findUnique({ where: { slug: AI_GOV_CMS_SLUG } });
    const fallback: AiGovernanceState = {
      draft: DEFAULT_AI_GOV_VARIANT,
      published: DEFAULT_AI_GOV_VARIANT,
      previousPublished: null,
      updatedAt: null,
    };
    if (!row) return fallback;
    try {
      const parsed = JSON.parse(row.bodyMd) as Partial<AiGovernanceState>;
      const draftRes = AiGovVariantSchema.safeParse(parsed.draft);
      const pubRes = AiGovVariantSchema.safeParse(parsed.published);
      const prevRes = parsed.previousPublished ? AiGovVariantSchema.safeParse(parsed.previousPublished) : null;
      return {
        draft: draftRes.success ? draftRes.data : DEFAULT_AI_GOV_VARIANT,
        published: pubRes.success ? pubRes.data : DEFAULT_AI_GOV_VARIANT,
        previousPublished: prevRes?.success ? prevRes.data : null,
        updatedAt: row.updatedAt.toISOString(),
      };
    } catch {
      return fallback;
    }
  }

  async saveAiGovernanceDraft(
    draft: AiGovVariant,
    actorId: string,
    ipAddress?: string,
  ): Promise<AiGovernanceState> {
    const current = await this.getAiGovernance();
    const next: AiGovernanceState = { ...current, draft };
    await this.prisma.cmsPage.upsert({
      where: { slug: AI_GOV_CMS_SLUG },
      create: { slug: AI_GOV_CMS_SLUG, title: 'AI Governance', bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
      update: { bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
    });
    await this.audit.record({
      actorId,
      action: 'settings.ai_gov_draft_saved',
      entityType: 'system_settings',
      entityId: AI_GOV_CMS_SLUG,
      ...(ipAddress ? { ipAddress } : {}),
    });
    return this.getAiGovernance();
  }

  async publishAiGovernance(actorId: string, ipAddress?: string): Promise<AiGovernanceState> {
    const current = await this.getAiGovernance();
    const next: AiGovernanceState = {
      draft: current.draft,
      published: current.draft,
      previousPublished: current.published,
      updatedAt: new Date().toISOString(),
    };
    await this.prisma.cmsPage.upsert({
      where: { slug: AI_GOV_CMS_SLUG },
      create: { slug: AI_GOV_CMS_SLUG, title: 'AI Governance', bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
      update: { bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
    });
    await this.audit.record({
      actorId,
      action: 'settings.ai_gov_published',
      entityType: 'system_settings',
      entityId: AI_GOV_CMS_SLUG,
      metadata: { model: next.published.defaultModel },
      ...(ipAddress ? { ipAddress } : {}),
    });
    return this.getAiGovernance();
  }

  async rollbackAiGovernance(actorId: string, ipAddress?: string): Promise<AiGovernanceState> {
    const current = await this.getAiGovernance();
    if (!current.previousPublished) {
      throw new BadRequestException('No previous published AI governance version to roll back to.');
    }
    const next: AiGovernanceState = {
      draft: current.previousPublished,
      published: current.previousPublished,
      previousPublished: current.published,
      updatedAt: new Date().toISOString(),
    };
    await this.prisma.cmsPage.upsert({
      where: { slug: AI_GOV_CMS_SLUG },
      create: { slug: AI_GOV_CMS_SLUG, title: 'AI Governance', bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
      update: { bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
    });
    await this.audit.record({
      actorId,
      action: 'settings.ai_gov_rolled_back',
      entityType: 'system_settings',
      entityId: AI_GOV_CMS_SLUG,
      ...(ipAddress ? { ipAddress } : {}),
    });
    return this.getAiGovernance();
  }

  async getEmailConfig(): Promise<EmailConfig> {
    const row = await this.prisma.cmsPage.findUnique({ where: { slug: EMAIL_CMS_SLUG } });
    if (!row) return DEFAULT_EMAIL_CONFIG;
    try {
      const parsed = EmailConfigSchema.safeParse(JSON.parse(row.bodyMd));
      return parsed.success ? parsed.data : DEFAULT_EMAIL_CONFIG;
    } catch {
      return DEFAULT_EMAIL_CONFIG;
    }
  }

  async updateEmailConfig(
    next: EmailConfig,
    actorId: string,
    ipAddress?: string,
  ): Promise<EmailConfig> {
    await this.prisma.cmsPage.upsert({
      where: { slug: EMAIL_CMS_SLUG },
      create: { slug: EMAIL_CMS_SLUG, title: 'Email Provider Configuration', bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
      update: { bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
    });
    await this.audit.record({
      actorId,
      action: 'settings.email_config_updated',
      entityType: 'system_settings',
      entityId: EMAIL_CMS_SLUG,
      metadata: { provider: next.provider, fromEmail: next.fromEmail },
      ...(ipAddress ? { ipAddress } : {}),
    });
    return next;
  }

  async getLanguagesConfig(): Promise<LanguagesConfig> {
    const row = await this.prisma.cmsPage.findUnique({ where: { slug: LANGUAGES_CMS_SLUG } });
    if (!row) return DEFAULT_LANGUAGES_CONFIG;
    try {
      const parsed = LanguagesConfigSchema.safeParse(JSON.parse(row.bodyMd));
      return parsed.success ? parsed.data : DEFAULT_LANGUAGES_CONFIG;
    } catch {
      return DEFAULT_LANGUAGES_CONFIG;
    }
  }

  async updateLanguagesConfig(
    next: LanguagesConfig,
    actorId: string,
    ipAddress?: string,
  ): Promise<LanguagesConfig> {
    if (!next.enabledLocales.includes(next.defaultLocale)) {
      throw new BadRequestException('Default locale must be included in enabledLocales.');
    }
    await this.prisma.cmsPage.upsert({
      where: { slug: LANGUAGES_CMS_SLUG },
      create: { slug: LANGUAGES_CMS_SLUG, title: 'Languages Configuration', bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
      update: { bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
    });
    await this.audit.record({
      actorId,
      action: 'settings.languages_updated',
      entityType: 'system_settings',
      entityId: LANGUAGES_CMS_SLUG,
      metadata: { defaultLocale: next.defaultLocale, enabledCount: next.enabledLocales.length },
      ...(ipAddress ? { ipAddress } : {}),
    });
    return next;
  }

  async getTwoFaPolicy(): Promise<TwoFaPolicy> {
    const row = await this.prisma.cmsPage.findUnique({ where: { slug: TWOFA_POLICY_CMS_SLUG } });
    if (!row) return DEFAULT_TWOFA_POLICY;
    try {
      const parsed = TwoFaPolicySchema.safeParse(JSON.parse(row.bodyMd));
      return parsed.success ? parsed.data : DEFAULT_TWOFA_POLICY;
    } catch {
      return DEFAULT_TWOFA_POLICY;
    }
  }

  async updateTwoFaPolicy(
    next: TwoFaPolicy,
    actorId: string,
    ipAddress?: string,
  ): Promise<TwoFaPolicy> {
    if (process.env.NODE_ENV === 'production' && !next.enforceForAllAdmins) {
      throw new BadRequestException(
        'Admin 2FA policy cannot be weakened in production. Use environment break-glass controls only if authorized.',
      );
    }
    await this.prisma.cmsPage.upsert({
      where: { slug: TWOFA_POLICY_CMS_SLUG },
      create: { slug: TWOFA_POLICY_CMS_SLUG, title: 'Admin 2FA Policy', bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
      update: { bodyMd: JSON.stringify(next), status: 'PUBLISHED' },
    });
    await this.audit.record({
      actorId,
      action: 'settings.2fa_policy_updated',
      entityType: 'system_settings',
      entityId: TWOFA_POLICY_CMS_SLUG,
      metadata: { enforceForAllAdmins: next.enforceForAllAdmins, maxSessionHours: next.maxSessionHours },
      ...(ipAddress ? { ipAddress } : {}),
    });
    return next;
  }
}
