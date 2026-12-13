import {
  BadRequestException,
  Body,
  Controller,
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

const UpsertSlotSchema = z.object({
  provider: z.enum(['GEMINI', 'RAPIDROUTER', 'OPENAI', 'ANTHROPIC', 'OPENROUTER']).default('GEMINI'),
  modelName: z.string().trim().min(1).max(120),
  enabled: z.boolean().default(true),
  priority: z.number().int().min(1).max(10).default(1),
  maxTokens: z.number().int().min(128).max(32768).default(2048),
  temperature: z.number().min(0).max(2).default(0.4),
  timeoutMs: z.number().int().min(1000).max(120000).default(15000),
  fallbackOnError: z.boolean().default(true),
});

@Controller('admin/support')
@UseGuards(AdminAuthGuard)
export class AiGovernanceController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get('ai-config')
  @RequirePermissions('view')
  async getOverview() {
    const [slots, events, approvedKnowledge, draftKnowledge] = await Promise.all([
      this.prisma.aiSupportSlotConfig.findMany({ orderBy: [{ priority: 'asc' }, { slotNumber: 'asc' }] }),
      this.prisma.aiSupportEventLog.findMany({ orderBy: { createdAt: 'desc' }, take: 30 }),
      this.prisma.aiKnowledgeItem.count({ where: { status: 'APPROVED' } }),
      this.prisma.aiKnowledgeItem.count({ where: { status: 'DRAFT' } }),
    ]);

    return {
      slots,
      events,
      knowledgeSummary: { approved: approvedKnowledge, draft: draftKnowledge },
    };
  }

  @Put('ai-config/:slotNumber')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  async upsertSlot(
    @Param('slotNumber') rawSlot: string,
    @Body() body: unknown,
    @Req() req: AuthenticatedRequest,
  ) {
    const slotNumber = Number(rawSlot);
    if (!Number.isInteger(slotNumber) || slotNumber < 1 || slotNumber > 6) {
      throw new BadRequestException('Slot number must be an integer between 1 and 6.');
    }
    const parsed = UpsertSlotSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }

    const saved = await this.prisma.aiSupportSlotConfig.upsert({
      where: { slotNumber },
      create: {
        slotNumber,
        ...parsed.data,
        updatedByAdmin: req.principal?.userId ?? null,
      },
      update: {
        ...parsed.data,
        updatedByAdmin: req.principal?.userId ?? null,
      },
    });

    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'AI_SUPPORT_SLOT_UPDATED',
      entityType: 'ai_support_slot_configs',
      entityId: saved.id,
      metadata: {
        slotNumber,
        provider: saved.provider,
        modelName: saved.modelName,
        enabled: saved.enabled,
      },
    });
    return saved;
  }

  @Get('ai-events')
  @RequirePermissions('view')
  async listEvents(@Query('limit') limitRaw?: string) {
    const limit = Math.min(Math.max(1, Number(limitRaw) || 50), 100);
    const events = await this.prisma.aiSupportEventLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return { events };
  }
}
