import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

export interface AuditEventInput {
  readonly actorId?: string | null;
  readonly action: string;
  readonly entityType: string;
  readonly entityId?: string | null;
  readonly metadata?: Prisma.InputJsonValue;
  readonly ipAddress?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditEventInput): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        ...(input.metadata !== undefined ? { metadataJson: input.metadata } : {}),
        ipAddress: input.ipAddress ?? null,
      },
    });
  }

  async listRecent(limit = 50) {
    const safeLimit = Math.min(Math.max(1, limit), 200);
    return this.prisma.auditLog.findMany({
      take: safeLimit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        actorId: true,
        action: true,
        entityType: true,
        entityId: true,
        ipAddress: true,
        createdAt: true,
      },
    });
  }

  async listPaginated(params: {
    page?: number;
    pageSize?: number;
    action?: string | undefined;
    entityType?: string | undefined;
  }) {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(Math.max(1, params.pageSize ?? 10), 50);
    const where: Prisma.AuditLogWhereInput = {
      ...(params.action ? { action: { contains: params.action.trim(), mode: 'insensitive' } } : {}),
      ...(params.entityType ? { entityType: params.entityType.trim() } : {}),
    };

    const [logs, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          actorId: true,
          action: true,
          entityType: true,
          entityId: true,
          ipAddress: true,
          createdAt: true,
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { logs, total, page, pageSize };
  }
}
