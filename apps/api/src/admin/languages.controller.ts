import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import {
  AdminAuthGuard,
  type AuthenticatedRequest,
  RequirePermissions,
  RequireRoles,
} from '../identity/auth.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  I18N_BUNDLE_VERSION,
  MASTER_EN_TEMPLATE,
  STARTER_LANGUAGE_CODES,
  STARTER_PACKS,
  WORLD_LANGUAGES,
  findWorldLanguage,
} from './i18n-master.js';
import { TranslationEngineService } from './translation-engine.service.js';

const UpsertLanguagePackSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  nativeName: z.string().trim().min(1).max(80).optional(),
  isDefault: z.boolean().optional(),
  isEnabled: z.boolean().optional(),
  dir: z.enum(['ltr', 'rtl']).optional(),
  direction: z.enum(['ltr', 'rtl']).optional(),
  messages: z.record(z.string(), z.string()).optional(),
});

const TogglePackSchema = z.object({ isEnabled: z.boolean() });

const UpsertEntrySchema = z.object({
  key: z.string().trim().min(1).max(160),
  value: z.string().max(4000),
});

const UpdateProvidersSchema = z.object({
  freeAutoFlowEnabled: z.boolean().optional(),
  rapidRouterEnabled: z.boolean().optional(),
  geminiEnabled: z.boolean().optional(),
  deeplEnabled: z.boolean().optional(),
  googleCloudEnabled: z.boolean().optional(),
});

const TestProviderSchema = z.object({
  provider: z.enum(['auto_chain', 'free_auto', 'rapidrouter', 'gemini', 'deepl', 'google_cloud']),
});

const DailySyncSchema = z.object({ enabled: z.boolean() });

const StartSyncJobSchema = z.object({
  codes: z.array(z.string().trim().min(2).max(16)).min(1).max(30),
  onlyMissing: z.boolean().default(true),
  masterEn: z.record(z.string(), z.string()).optional(),
});

function normalizeCode(raw: string): string {
  const code = raw.trim().toLowerCase();
  if (!/^[a-z]{2}(-[a-z0-9]{2,8})?$/.test(code)) {
    throw new BadRequestException('Invalid locale code (e.g. en, es, fr, pt-br).');
  }
  return code;
}

@Controller('admin/i18n-packs')
@UseGuards(AdminAuthGuard)
export class LanguagesAdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly engine: TranslationEngineService,
  ) {}

  private async ensureStarterPacksSynced() {
    for (const code of STARTER_LANGUAGE_CODES) {
      const meta = findWorldLanguage(code);
      if (!meta) continue;
      await this.prisma.languagePack.upsert({
        where: { code },
        create: {
          code,
          name: meta.name,
          nativeName: meta.nativeName,
          direction: meta.dir,
          isDefault: code === 'en',
          isEnabled: true,
        },
        update: {},
      });
    }
  }

  @Get()
  @RequirePermissions('view')
  async listPacks() {
    await this.ensureStarterPacksSynced();
    const packs = await this.prisma.languagePack.findMany({
      orderBy: [{ isDefault: 'desc' }, { code: 'asc' }],
      include: { _count: { select: { entries: true } } },
    });
    return {
      bundleVersion: I18N_BUNDLE_VERSION,
      masterKeyCount: Object.keys(MASTER_EN_TEMPLATE).length,
      languages: packs.map((p) => {
        const lc = p.code.toLowerCase();
        const isStarter = STARTER_LANGUAGE_CODES.includes(lc);
        const builtInKeyCount = Object.keys(STARTER_PACKS[lc] ?? {}).length;
        return {
          id: p.id,
          code: p.code,
          name: p.name,
          nativeName: p.nativeName,
          dir: (p.direction === 'rtl' ? 'rtl' : 'ltr') as 'ltr' | 'rtl',
          direction: p.direction,
          isDefault: p.isDefault,
          isEnabled: p.isEnabled,
          isStarter,
          builtInKeyCount,
          hasCustomFile: p._count.entries > 0,
          uploadedKeyCount: p._count.entries,
          entryCount: p._count.entries,
          updatedAt: p.updatedAt,
        };
      }),
    };
  }

  @Get('catalog')
  @RequirePermissions('view')
  getCatalog() {
    return {
      bundleVersion: I18N_BUNDLE_VERSION,
      masterEn: MASTER_EN_TEMPLATE,
      starterLanguageCodes: STARTER_LANGUAGE_CODES,
      starterPacks: STARTER_PACKS,
      worldLanguages: WORLD_LANGUAGES,
    };
  }

  @Get('providers')
  @RequirePermissions('view')
  getProviders() {
    return this.engine.getProvidersStatus();
  }

  @Put('providers')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  async updateProviders(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = UpdateProvidersSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }
    const status = await this.engine.updateProvidersConfig(parsed.data, req.principal?.userId);
    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'I18N_PROVIDERS_UPDATED',
      entityType: 'system_variables',
      entityId: 'TRANSLATION_PROVIDERS_CONFIG',
      metadata: parsed.data,
    });
    return status;
  }

  @Post('providers/test')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  async testProvider(@Body() body: unknown) {
    const parsed = TestProviderSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }
    return this.engine.testProvider(parsed.data.provider);
  }

  @Get('daily-sync')
  @RequirePermissions('view')
  async getDailySync() {
    const enabled = await this.engine.getDailySyncEnabled();
    return { enabled };
  }

  @Put('daily-sync')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  async setDailySync(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = DailySyncSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid daily sync payload.');
    const enabled = await this.engine.setDailySyncEnabled(
      parsed.data.enabled,
      req.principal?.userId,
    );
    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'I18N_DAILY_SYNC_UPDATED',
      entityType: 'system_variables',
      entityId: 'I18N_DAILY_SYNC_ENABLED',
      metadata: { enabled },
    });
    return { enabled };
  }

  @Get('demand')
  @RequirePermissions('view')
  async getDemand() {
    const row = await this.prisma.systemVariable.findUnique({
      where: { key: 'I18N_VISITOR_DEMAND' },
    });
    if (!row?.value) return { items: [] };
    try {
      const parsed = JSON.parse(row.value) as Array<{
        code: string;
        count: number;
        lastSeenAt: string | null;
      }>;
      const items = Array.isArray(parsed)
        ? [...parsed].sort((a, b) => b.count - a.count)
        : [];
      return { items };
    } catch {
      return { items: [] };
    }
  }

  @Delete('demand/:code')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  async dismissDemand(@Param('code') rawCode: string) {
    const code = normalizeCode(rawCode);
    const row = await this.prisma.systemVariable.findUnique({
      where: { key: 'I18N_VISITOR_DEMAND' },
    });
    if (!row?.value) return { dismissed: true };
    try {
      const parsed = JSON.parse(row.value) as Array<{
        code: string;
        count: number;
        lastSeenAt: string | null;
      }>;
      const next = (Array.isArray(parsed) ? parsed : []).filter((i) => i.code !== code);
      await this.prisma.systemVariable.update({
        where: { key: 'I18N_VISITOR_DEMAND' },
        data: { value: JSON.stringify(next) },
      });
    } catch {
      // ignore malformed stored JSON
    }
    return { dismissed: true };
  }

  @Post('sync-jobs')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  async startSyncJob(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = StartSyncJobSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }
    const started = this.engine.startSyncJob(parsed.data);
    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'I18N_SYNC_JOB_STARTED',
      entityType: 'language_packs',
      entityId: started.jobId,
      metadata: { codes: parsed.data.codes, onlyMissing: parsed.data.onlyMissing },
    });
    return started;
  }

  @Get('sync-jobs/:jobId')
  @RequirePermissions('view')
  getSyncJob(@Param('jobId') jobId: string) {
    const job = this.engine.getSyncJob(jobId);
    if (!job) throw new NotFoundException('Sync job not found.');
    return job;
  }

  @Get(':code/pack')
  @RequirePermissions('view')
  async getPackDetails(@Param('code') rawCode: string) {
    const code = normalizeCode(rawCode);
    const defaults = STARTER_PACKS[code] ?? {};
    const pack = await this.prisma.languagePack.findUnique({
      where: { code },
      include: { entries: { orderBy: { key: 'asc' } } },
    });
    const messages: Record<string, string> = {};
    if (pack) {
      for (const e of pack.entries) messages[e.key] = e.value;
    }
    return { code, defaults, messages };
  }

  @Put(':code')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  async upsertPack(
    @Param('code') rawCode: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const code = normalizeCode(rawCode);
    const parsed = UpsertLanguagePackSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }

    const meta = findWorldLanguage(code);
    const direction = parsed.data.dir ?? parsed.data.direction ?? meta?.dir ?? 'ltr';
    const name = parsed.data.name ?? meta?.name ?? code.toUpperCase();
    const nativeName = parsed.data.nativeName ?? meta?.nativeName ?? name;
    const isDefault = parsed.data.isDefault ?? code === 'en';
    const isEnabled = parsed.data.isEnabled ?? true;

    if (isDefault) {
      await this.prisma.languagePack.updateMany({
        where: { isDefault: true, NOT: { code } },
        data: { isDefault: false },
      });
    }

    const saved = await this.prisma.languagePack.upsert({
      where: { code },
      create: { code, name, nativeName, direction, isDefault, isEnabled },
      update: { name, nativeName, direction, isDefault, isEnabled },
    });

    if (parsed.data.messages) {
      const entries = Object.entries(parsed.data.messages);
      await this.prisma.translationEntry.deleteMany({ where: { packId: saved.id } });
      if (entries.length > 0) {
        await this.prisma.translationEntry.createMany({
          data: entries
            .map(([k, v]) => ({ packId: saved.id, key: k.trim(), value: String(v).trim() }))
            .filter((item) => item.key.length > 0 && item.value.length > 0),
          skipDuplicates: true,
        });
      }
    }

    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'LANGUAGE_PACK_SAVED',
      entityType: 'language_packs',
      entityId: saved.id,
      metadata: {
        code,
        isDefault: saved.isDefault,
        isEnabled: saved.isEnabled,
        overrideCount: parsed.data.messages ? Object.keys(parsed.data.messages).length : undefined,
      },
    });
    return saved;
  }

  @Post(':code/reset')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  async resetPack(@Param('code') rawCode: string, @Req() req: AuthenticatedRequest) {
    const code = normalizeCode(rawCode);
    const existing = await this.prisma.languagePack.findUnique({ where: { code } });
    if (!existing) throw new NotFoundException('Language pack not found.');
    const deleted = await this.prisma.translationEntry.deleteMany({
      where: { packId: existing.id },
    });
    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'LANGUAGE_PACK_RESET',
      entityType: 'language_packs',
      entityId: existing.id,
      metadata: { code, deletedOverrides: deleted.count },
    });
    return { reset: true, deletedOverrides: deleted.count };
  }

  @Patch(':code/toggle')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('configure')
  async togglePack(
    @Param('code') rawCode: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const code = normalizeCode(rawCode);
    const parsed = TogglePackSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid toggle payload.');
    const existing = await this.prisma.languagePack.findUnique({ where: { code } });
    if (!existing) throw new NotFoundException('Language pack not found.');
    const updated = await this.prisma.languagePack.update({
      where: { code },
      data: { isEnabled: parsed.data.isEnabled },
    });
    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'LANGUAGE_PACK_TOGGLED',
      entityType: 'language_packs',
      entityId: updated.id,
      metadata: { code, isEnabled: updated.isEnabled },
    });
    return updated;
  }

  @Delete(':code')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('delete')
  async deletePack(@Param('code') rawCode: string, @Req() req: AuthenticatedRequest) {
    const code = normalizeCode(rawCode);
    const existing = await this.prisma.languagePack.findUnique({ where: { code } });
    if (!existing) throw new NotFoundException('Language pack not found.');
    if (existing.isDefault || code === 'en') {
      throw new BadRequestException('Cannot delete the default language pack.');
    }
    await this.prisma.languagePack.delete({ where: { code } });
    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'LANGUAGE_PACK_DELETED',
      entityType: 'language_packs',
      entityId: existing.id,
      metadata: { code },
    });
    return { deleted: true };
  }

  @Get(':code/entries')
  @RequirePermissions('view')
  async listEntries(@Param('code') rawCode: string) {
    const code = normalizeCode(rawCode);
    const pack = await this.prisma.languagePack.findUnique({ where: { code } });
    if (!pack) throw new NotFoundException('Language pack not found.');
    const entries = await this.prisma.translationEntry.findMany({
      where: { packId: pack.id },
      orderBy: { key: 'asc' },
    });
    return { code, entries };
  }

  @Put(':code/entries')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER')
  @RequirePermissions('edit')
  async upsertEntry(
    @Param('code') rawCode: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const code = normalizeCode(rawCode);
    const parsed = UpsertEntrySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }
    const pack = await this.prisma.languagePack.findUnique({ where: { code } });
    if (!pack) throw new NotFoundException('Language pack not found.');
    const saved = await this.prisma.translationEntry.upsert({
      where: { packId_key: { packId: pack.id, key: parsed.data.key } },
      create: { packId: pack.id, key: parsed.data.key, value: parsed.data.value },
      update: { value: parsed.data.value },
    });
    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'TRANSLATION_ENTRY_SAVED',
      entityType: 'translation_entries',
      entityId: saved.id,
      metadata: { code, key: saved.key },
    });
    return saved;
  }
}

@Controller('i18n')
export class LanguagesPublicController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: TranslationEngineService,
  ) {}

  @Post('auto-translate')
  async autoTranslateBatch(@Body() body: unknown) {
    const parsed = z
      .object({
        lang: z.string().trim().min(2).max(16),
        texts: z.array(z.string().max(2500)).max(80),
      })
      .safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException('Invalid auto-translate payload (lang, texts<=80).');
    }
    const code = normalizeCode(parsed.data.lang);
    return this.engine.translateLiveTexts(code, parsed.data.texts);
  }

  @Get('active')
  async listActiveLanguages() {
    const packs = await this.prisma.languagePack.findMany({
      where: { isEnabled: true },
      orderBy: [{ isDefault: 'desc' }, { code: 'asc' }],
      select: { code: true, name: true, nativeName: true, direction: true, isDefault: true },
    });
    if (packs.length === 0) {
      return {
        defaultLocale: 'en',
        languages: STARTER_LANGUAGE_CODES.map((code) => {
          const meta = findWorldLanguage(code);
          return {
            code,
            name: meta?.name ?? code.toUpperCase(),
            nativeName: meta?.nativeName ?? code.toUpperCase(),
            direction: meta?.dir ?? 'ltr',
            isDefault: code === 'en',
          };
        }),
      };
    }
    const defaultPack = packs.find((p) => p.isDefault) ?? packs[0];
    return {
      defaultLocale: defaultPack?.code ?? 'en',
      languages: packs.map((p) => ({
        code: p.code,
        name: p.name,
        nativeName: p.nativeName,
        direction: p.direction,
        isDefault: p.isDefault,
      })),
    };
  }

  @Post('demand')
  async recordVisitorDemand(@Body() body: unknown) {
    const parsed = z.object({ code: z.string().trim().min(2).max(16) }).safeParse(body);
    if (!parsed.success) return { recorded: false };
    let code: string;
    try {
      code = normalizeCode(parsed.data.code);
    } catch {
      return { recorded: false };
    }
    if (code === 'en') return { recorded: false };

    const existingPack = await this.prisma.languagePack.findUnique({ where: { code } });
    if (existingPack?.isEnabled) return { recorded: false };

    const row = await this.prisma.systemVariable.findUnique({
      where: { key: 'I18N_VISITOR_DEMAND' },
    });
    let list: Array<{ code: string; count: number; lastSeenAt: string }> = [];
    if (row?.value) {
      try {
        const raw = JSON.parse(row.value) as unknown;
        if (Array.isArray(raw)) {
          list = raw as Array<{ code: string; count: number; lastSeenAt: string }>;
        }
      } catch {
        list = [];
      }
    }

    const now = new Date().toISOString();
    const hit = list.find((i) => i.code === code);
    if (hit) {
      hit.count = (hit.count || 0) + 1;
      hit.lastSeenAt = now;
    } else {
      list.push({ code, count: 1, lastSeenAt: now });
    }
    list.sort((a, b) => b.count - a.count);
    const capped = list.slice(0, 50);

    await this.prisma.systemVariable.upsert({
      where: { key: 'I18N_VISITOR_DEMAND' },
      create: {
        key: 'I18N_VISITOR_DEMAND',
        value: JSON.stringify(capped),
        valueType: 'JSON',
        category: 'I18N',
        description: 'Unsupported visitor browser locale demand counters',
        isPublic: false,
      },
      update: { value: JSON.stringify(capped) },
    });
    return { recorded: true, code };
  }

  @Get(':code')
  async getPublicDictionary(@Param('code') rawCode: string) {
    const code = normalizeCode(rawCode);
    const defaults = STARTER_PACKS[code] ?? {};
    const pack = await this.prisma.languagePack.findFirst({
      where: { code, isEnabled: true },
      include: { entries: { orderBy: { key: 'asc' } } },
    });
    if (!pack && Object.keys(defaults).length === 0) {
      throw new NotFoundException('Language pack not found or disabled.');
    }
    if (pack && !pack.isEnabled) {
      throw new NotFoundException('Language pack not found or disabled.');
    }
    const messages: Record<string, string> = {
      ...MASTER_EN_TEMPLATE,
      ...defaults,
    };
    if (pack) {
      for (const e of pack.entries) {
        messages[e.key] = e.value;
      }
    }
    return {
      code,
      direction: pack?.direction ?? findWorldLanguage(code)?.dir ?? 'ltr',
      messages,
    };
  }
}
