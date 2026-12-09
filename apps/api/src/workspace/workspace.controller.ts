import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, type AuthenticatedRequest } from '../identity/auth.guard.js';
import { WorkspaceService } from './workspace.service.js';

const RecordExecutionSchema = z.object({
  toolSlug: z.string().min(2).max(120),
  status: z.enum(['COMPLETE', 'FAILED']),
  durationMs: z.number().int().nonnegative().optional(),
});

const CreateSavedItemSchema = z.object({
  toolSlug: z.string().min(2).max(120),
  title: z.string().trim().min(1).max(140),
  payload: z.record(z.unknown()),
  isFavorite: z.boolean().optional(),
});

@Controller('workspace')
@UseGuards(AuthGuard)
export class WorkspaceController {
  constructor(private readonly workspace: WorkspaceService) {}

  @Get('executions')
  async listExecutions(@Req() req: AuthenticatedRequest) {
    const executions = await this.workspace.listRecentExecutions(req.principal!.personalWorkspaceId);
    return { executions };
  }

  @Post('executions')
  async recordExecution(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = RecordExecutionSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const execution = await this.workspace.recordExecution({
      workspaceId: req.principal!.personalWorkspaceId,
      ownerId: req.principal!.userId,
      toolSlug: parsed.data.toolSlug,
      status: parsed.data.status,
      ...(parsed.data.durationMs !== undefined ? { durationMs: parsed.data.durationMs } : {}),
    });
    return { execution };
  }

  @Get('saved-items')
  async listSavedItems(@Req() req: AuthenticatedRequest) {
    const items = await this.workspace.listSavedItems(req.principal!.personalWorkspaceId);
    return { items };
  }

  @Post('saved-items')
  async createSavedItem(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = CreateSavedItemSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const item = await this.workspace.createSavedItem({
      workspaceId: req.principal!.personalWorkspaceId,
      ownerId: req.principal!.userId,
      toolSlug: parsed.data.toolSlug,
      title: parsed.data.title,
      payloadJson: parsed.data.payload as Prisma.InputJsonValue,
      ...(parsed.data.isFavorite !== undefined ? { isFavorite: parsed.data.isFavorite } : {}),
    });
    return { item };
  }
}
