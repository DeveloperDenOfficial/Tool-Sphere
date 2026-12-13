import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { AuditService } from '../audit/audit.service.js';
import {
  AdminAuthGuard,
  type AuthenticatedRequest,
  RequirePermissions,
  RequireRoles,
} from '../identity/auth.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';

const DEFAULT_CATEGORIES: Record<string, boolean> = {
  CRITICAL_SYSTEM: true,
  BACKEND_API: true,
  DATABASE: true,
  FRONTEND_USER: true,
  ADMIN_PANEL: true,
  AUTH: true,
  AI_PROVIDER: true,
  TOOL_EXECUTION: true,
  STORAGE_R2: true,
  EMAIL_SMTP: true,
};

const AlertConfigSchema = z.object({
  minSeverity: z.enum(['INFO', 'WARNING', 'CRITICAL']).default('WARNING'),
  cooldownMinutes: z.number().int().min(1).max(1440).default(15),
  notifyOnResolve: z.boolean().default(true),
  categoriesJson: z.record(z.string(), z.boolean()).default(DEFAULT_CATEGORIES),
});

@Controller('admin/monitoring')
@UseGuards(AdminAuthGuard)
export class MonitoringConfigController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get('health')
  @RequirePermissions('view')
  async getSystemHealth() {
    const dbStart = Date.now();
    let dbStatus: 'UP' | 'DOWN' = 'UP';
    let dbLatencyMs = 0;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbLatencyMs = Date.now() - dbStart;
    } catch {
      dbStatus = 'DOWN';
      dbLatencyMs = Date.now() - dbStart;
    }

    const mem = process.memoryUsage();
    const [openIncidents, criticalIncidents, failedDeliveries, totalUsers, totalTools, totalExecs] =
      await Promise.all([
        this.prisma.monitoringIncident.count({ where: { status: { not: 'RESOLVED' } } }),
        this.prisma.monitoringIncident.count({
          where: { status: { not: 'RESOLVED' }, severity: 'CRITICAL' },
        }),
        this.prisma.deliveryLog.count({ where: { status: 'FAILED' } }),
        this.prisma.user.count(),
        this.prisma.tool.count(),
        this.prisma.toolExecution.count(),
      ]);

    return {
      status: dbStatus === 'UP' && criticalIncidents === 0 ? 'HEALTHY' : 'DEGRADED',
      checkedAt: new Date().toISOString(),
      process: {
        nodeVersion: process.version,
        uptimeSeconds: Math.round(process.uptime()),
        rssMb: Number((mem.rss / 1024 / 1024).toFixed(1)),
        heapUsedMb: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
        heapTotalMb: Number((mem.heapTotal / 1024 / 1024).toFixed(1)),
      },
      database: {
        status: dbStatus,
        latencyMs: dbLatencyMs,
      },
      counters: {
        openIncidents,
        criticalIncidents,
        failedDeliveries,
        totalUsers,
        totalTools,
        totalExecs,
      },
    };
  }

  @Get('alert-config')
  @RequirePermissions('view')
  async getAlertConfig() {
    const existing = await this.prisma.monitoringAlertConfig.findUnique({ where: { id: 1 } });
    if (existing) return existing;
    return this.prisma.monitoringAlertConfig.create({
      data: {
        id: 1,
        categoriesJson: DEFAULT_CATEGORIES as unknown as Prisma.InputJsonValue,
      },
    });
  }

  @Put('alert-config')
  @RequireRoles('SUPER_ADMIN', 'PLATFORM_ADMIN')
  @RequirePermissions('configure')
  async updateAlertConfig(@Body() body: unknown, @Req() req: AuthenticatedRequest) {
    const parsed = AlertConfigSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((i) => i.message).join(' '));
    }
    const saved = await this.prisma.monitoringAlertConfig.upsert({
      where: { id: 1 },
      create: {
        id: 1,
        minSeverity: parsed.data.minSeverity,
        cooldownMinutes: parsed.data.cooldownMinutes,
        notifyOnResolve: parsed.data.notifyOnResolve,
        categoriesJson: parsed.data.categoriesJson as unknown as Prisma.InputJsonValue,
        updatedByAdmin: req.principal?.userId ?? null,
      },
      update: {
        minSeverity: parsed.data.minSeverity,
        cooldownMinutes: parsed.data.cooldownMinutes,
        notifyOnResolve: parsed.data.notifyOnResolve,
        categoriesJson: parsed.data.categoriesJson as unknown as Prisma.InputJsonValue,
        updatedByAdmin: req.principal?.userId ?? null,
      },
    });
    await this.audit.record({
      actorId: req.principal?.userId ?? null,
      action: 'MONITORING_ALERT_CONFIG_UPDATED',
      entityType: 'monitoring_alert_configs',
      entityId: '1',
      metadata: {
        minSeverity: saved.minSeverity,
        cooldownMinutes: saved.cooldownMinutes,
        notifyOnResolve: saved.notifyOnResolve,
      },
    });
    return saved;
  }
}
