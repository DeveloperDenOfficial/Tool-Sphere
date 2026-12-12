import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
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
  payload: z.record(z.string(), z.unknown()),
  isFavorite: z.boolean().optional(),
});

const CreateWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

const InviteMemberSchema = z.object({
  email: z.string().email().max(254),
  role: z.enum(['ADMIN', 'MANAGER', 'MEMBER', 'VIEWER']).default('MEMBER'),
});

const AcceptInviteSchema = z.object({
  token: z.string().min(16).max(256),
});

@Controller('workspace')
@UseGuards(AuthGuard)
export class WorkspaceController {
  constructor(private readonly workspace: WorkspaceService) {}

  @Get('list')
  async listWorkspaces(@Req() req: AuthenticatedRequest) {
    const workspaces = await this.workspace.listUserWorkspaces(req.principal!.userId);
    return { workspaces };
  }

  @Post('create')
  async createWorkspace(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = CreateWorkspaceSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    const workspace = await this.workspace.createTeamWorkspace(req.principal!.userId, parsed.data.name);
    return { workspace };
  }

  @Post(':id/invitations')
  async inviteMember(
    @Req() req: AuthenticatedRequest,
    @Param('id') workspaceId: string,
    @Body() body: unknown,
  ) {
    const parsed = InviteMemberSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.workspace.inviteMember({
      workspaceId,
      actorId: req.principal!.userId,
      email: parsed.data.email,
      role: parsed.data.role,
    });
  }

  @Post('invitations/accept')
  async acceptInvite(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    const parsed = AcceptInviteSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.workspace.acceptInvitation(
      req.principal!.userId,
      req.principal!.email,
      parsed.data.token,
    );
  }

  @Delete(':id/members/:userId')
  async removeMember(
    @Req() req: AuthenticatedRequest,
    @Param('id') workspaceId: string,
    @Param('userId') memberUserId: string,
  ) {
    return this.workspace.removeMember(workspaceId, req.principal!.userId, memberUserId);
  }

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
