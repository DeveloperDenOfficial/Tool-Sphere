import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class WorkspaceService {
  constructor(private readonly prisma: PrismaService) {}

  async recordExecution(params: {
    readonly workspaceId: string;
    readonly ownerId: string;
    readonly toolSlug: string;
    readonly status: 'COMPLETE' | 'FAILED';
    readonly durationMs?: number;
  }) {
    const tool = await this.prisma.tool.findUnique({ where: { slug: params.toolSlug } });
    if (!tool) {
      throw new NotFoundException(`Tool '${params.toolSlug}' not found`);
    }

    return this.prisma.runInTenantContext(params.workspaceId, (tx) =>
      tx.toolExecution.create({
        data: {
          workspaceId: params.workspaceId,
          ownerId: params.ownerId,
          toolId: tool.id,
          status: params.status,
          durationMs: params.durationMs ?? null,
        },
      }),
    );
  }

  async listRecentExecutions(workspaceId: string) {
    return this.prisma.runInTenantContext(workspaceId, (tx) =>
      tx.toolExecution.findMany({
        include: { tool: { select: { slug: true, name: true, executionMethod: true } } },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
    );
  }

  async createSavedItem(params: {
    readonly workspaceId: string;
    readonly ownerId: string;
    readonly toolSlug: string;
    readonly title: string;
    readonly payloadJson: Prisma.InputJsonValue;
    readonly isFavorite?: boolean;
  }) {
    const tool = await this.prisma.tool.findUnique({ where: { slug: params.toolSlug } });
    if (!tool) {
      throw new NotFoundException(`Tool '${params.toolSlug}' not found`);
    }

    return this.prisma.runInTenantContext(params.workspaceId, (tx) =>
      tx.savedItem.create({
        data: {
          workspaceId: params.workspaceId,
          ownerId: params.ownerId,
          toolId: tool.id,
          title: params.title,
          payloadJson: params.payloadJson,
          isFavorite: params.isFavorite ?? false,
        },
      }),
    );
  }

  async listSavedItems(workspaceId: string) {
    return this.prisma.runInTenantContext(workspaceId, (tx) =>
      tx.savedItem.findMany({
        include: { tool: { select: { slug: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    );
  }
}
