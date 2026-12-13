import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Query,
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

const UpsertSystemVariableSchema = z.object({
  value: z.string().max(10_000),
  valueType: z.enum(['STRING', 'NUMBER', 'BOOLEAN', 'JSON']).default('STRING'),
  category: z.string().trim().min(1).max(48).default('GENERAL'),
  description: z.string().trim().max(300).optional().nullable(),
  isPublic: z.boolean().default(false),
});

@Controller('admin')
@UseGuards(AdminAuthGuard)
export class VaultSettingsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get('system-variables')
  @RequirePermissions('view')
  async listVariables(@Query('category') category?: string) {
    const items = await this.prisma.systemVariable.findMany({
      ...(category?.trim() ? { where: { category: category.trim() } } : {}),
      orderBy: [{ category: 'asc' }, { key: 'asc' }],
    });
    return { items };
  }

  @Put('system-variables/:key')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  async upsertVariable(
    @Param('key') rawKey: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const key = rawKey.trim().toUpperCase();
    if (!/^[A-Z0-9_.-]{2,120}$/.test(key)) {
      throw new BadRequestException(
        'Variable key must use uppercase letters, digits, underscores, dots, or hyphens.',
      );
    }
    const parsed = UpsertSystemVariableSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }

    if (parsed.data.valueType === 'NUMBER' && Number.isNaN(Number(parsed.data.value))) {
      throw new BadRequestException('Value must be a valid number.');
    }
    if (
      parsed.data.valueType === 'BOOLEAN' &&
      parsed.data.value !== 'true' &&
      parsed.data.value !== 'false'
    ) {
      throw new BadRequestException('Boolean value must be "true" or "false".');
    }
    if (parsed.data.valueType === 'JSON') {
      try {
        JSON.parse(parsed.data.value);
      } catch {
        throw new BadRequestException('Value must be valid JSON.');
      }
    }

    const saved = await this.prisma.systemVariable.upsert({
      where: { key },
      create: {
        key,
        value: parsed.data.value,
        valueType: parsed.data.valueType,
        category: parsed.data.category,
        description: parsed.data.description ?? null,
        isPublic: parsed.data.isPublic,
        updatedByAdmin: req.principal?.userId ?? null,
      },
      update: {
        value: parsed.data.value,
        valueType: parsed.data.valueType,
        category: parsed.data.category,
        description: parsed.data.description ?? null,
        isPublic: parsed.data.isPublic,
        updatedByAdmin: req.principal?.userId ?? null,
      },
    });

    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'SYSTEM_VARIABLE_UPDATED',
      entityType: 'system_variables',
      entityId: saved.id,
      metadata: { key: saved.key, valueType: saved.valueType, category: saved.category },
    });
    return saved;
  }

  @Delete('system-variables/:key')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  async deleteVariable(@Param('key') rawKey: string, @Req() req: AuthenticatedRequest) {
    const key = rawKey.trim().toUpperCase();
    const existing = await this.prisma.systemVariable.findUnique({ where: { key } });
    if (!existing) throw new BadRequestException('System variable not found.');
    await this.prisma.systemVariable.delete({ where: { key } });
    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'SYSTEM_VARIABLE_DELETED',
      entityType: 'system_variables',
      entityId: existing.id,
      metadata: { key },
    });
    return { deleted: true };
  }

  @Get('email/delivery-logs')
  @RequirePermissions('view')
  async listEmailDeliveryLogs(@Query('limit') limitRaw?: string) {
    const limit = Math.min(Math.max(1, Number(limitRaw) || 50), 100);
    const logs = await this.prisma.emailDeliveryLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return { logs };
  }
}
