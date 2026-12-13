import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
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

const UpsertLanguagePackSchema = z.object({
  name: z.string().trim().min(1).max(80),
  nativeName: z.string().trim().min(1).max(80),
  isDefault: z.boolean().default(false),
  isEnabled: z.boolean().default(true),
  direction: z.enum(['ltr', 'rtl']).default('ltr'),
});

const TogglePackSchema = z.object({ isEnabled: z.boolean() });

const UpsertEntrySchema = z.object({
  key: z.string().trim().min(1).max(160),
  value: z.string().max(4000),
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
  ) {}

  @Get()
  @RequirePermissions('view')
  async listPacks() {
    const packs = await this.prisma.languagePack.findMany({
      orderBy: [{ isDefault: 'desc' }, { code: 'asc' }],
      include: { _count: { select: { entries: true } } },
    });
    return {
      languages: packs.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        nativeName: p.nativeName,
        isDefault: p.isDefault,
        isEnabled: p.isEnabled,
        direction: p.direction,
        entryCount: p._count.entries,
        updatedAt: p.updatedAt,
      })),
    };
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

    if (parsed.data.isDefault) {
      await this.prisma.languagePack.updateMany({
        where: { isDefault: true, NOT: { code } },
        data: { isDefault: false },
      });
    }

    const saved = await this.prisma.languagePack.upsert({
      where: { code },
      create: { code, ...parsed.data },
      update: parsed.data,
    });
    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'LANGUAGE_PACK_SAVED',
      entityType: 'language_packs',
      entityId: saved.id,
      metadata: { code, isDefault: saved.isDefault, isEnabled: saved.isEnabled },
    });
    return saved;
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
    if (existing.isDefault) {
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
  constructor(private readonly prisma: PrismaService) {}

  @Get(':code')
  async getPublicDictionary(@Param('code') rawCode: string) {
    const code = normalizeCode(rawCode);
    const pack = await this.prisma.languagePack.findFirst({
      where: { code, isEnabled: true },
      include: { entries: { orderBy: { key: 'asc' } } },
    });
    if (!pack) throw new NotFoundException('Language pack not found or disabled.');
    const messages: Record<string, string> = {};
    for (const e of pack.entries) {
      messages[e.key] = e.value;
    }
    return { code: pack.code, direction: pack.direction, messages };
  }
}
