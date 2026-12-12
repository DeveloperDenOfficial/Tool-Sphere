import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, WorkspaceRole } from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import { generateSessionToken, hashToken } from '../identity/crypto.utils.js';
import { EmailProvider } from '../notifications/email.provider.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class WorkspaceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly emailProvider: EmailProvider,
  ) {}

  async listUserWorkspaces(userId: string) {
    const memberships = await this.prisma.workspaceMember.findMany({
      where: { userId },
      include: {
        workspace: {
          include: { _count: { select: { members: true } } },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return memberships.map((m) => ({
      id: m.workspace.id,
      name: m.workspace.name,
      type: m.workspace.type,
      role: m.role,
      memberCount: m.workspace._count.members,
    }));
  }

  async createTeamWorkspace(userId: string, name: string) {
    const created = await this.prisma.$transaction(async (tx) => {
      const ws = await tx.workspace.create({
        data: { ownerId: userId, name: name.trim(), type: 'TEAM' },
      });
      await tx.workspaceMember.create({
        data: { workspaceId: ws.id, userId, role: 'OWNER' },
      });
      await tx.creditAccount.create({
        data: { workspaceId: ws.id, availableBalance: 0, reservedBalance: 0 },
      });
      return ws;
    });

    await this.audit.record({
      actorId: userId,
      action: 'workspace.create_team',
      entityType: 'workspace',
      entityId: created.id,
    });

    return created;
  }

  private async assertWorkspaceAdmin(workspaceId: string, userId: string): Promise<void> {
    const member = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!member || (member.role !== 'OWNER' && member.role !== 'ADMIN')) {
      throw new ForbiddenException('Workspace Owner or Admin role required.');
    }
  }

  async inviteMember(params: {
    readonly workspaceId: string;
    readonly actorId: string;
    readonly email: string;
    readonly role: WorkspaceRole;
  }) {
    await this.assertWorkspaceAdmin(params.workspaceId, params.actorId);
    const normalizedEmail = params.email.trim().toLowerCase();
    const rawToken = generateSessionToken();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7); // 7 days

    const invite = await this.prisma.workspaceInvitation.create({
      data: {
        workspaceId: params.workspaceId,
        email: normalizedEmail,
        role: params.role,
        tokenHash: hashToken(rawToken),
        invitedById: params.actorId,
        expiresAt,
      },
    });

    void this.emailProvider
      .send({
        to: normalizedEmail,
        subject: 'You have been invited to a Tool Sphere workspace',
        html: `<p>You were invited as <strong>${params.role}</strong>. Use token: <code>${rawToken}</code></p>`,
      })
      .catch(() => undefined);

    return { invitationId: invite.id, email: normalizedEmail, role: params.role, expiresAt };
  }

  async acceptInvitation(userId: string, userEmail: string, rawToken: string) {
    const invite = await this.prisma.workspaceInvitation.findUnique({
      where: { tokenHash: hashToken(rawToken) },
    });

    if (
      !invite ||
      invite.acceptedAt !== null ||
      invite.revokedAt !== null ||
      invite.expiresAt <= new Date()
    ) {
      throw new BadRequestException('Invalid or expired workspace invitation.');
    }

    if (invite.email !== userEmail.trim().toLowerCase()) {
      throw new ForbiddenException('Invitation email does not match signed-in account.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.workspaceMember.upsert({
        where: { workspaceId_userId: { workspaceId: invite.workspaceId, userId } },
        create: { workspaceId: invite.workspaceId, userId, role: invite.role },
        update: { role: invite.role },
      });
      await tx.workspaceInvitation.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      });
    });

    return { workspaceId: invite.workspaceId, role: invite.role };
  }

  async removeMember(workspaceId: string, actorId: string, memberUserId: string) {
    await this.assertWorkspaceAdmin(workspaceId, actorId);
    const ws = await this.prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId } });
    if (ws.ownerId === memberUserId) {
      throw new BadRequestException('Cannot remove the workspace owner.');
    }

    await this.prisma.workspaceMember.delete({
      where: { workspaceId_userId: { workspaceId, userId: memberUserId } },
    });

    await this.audit.record({
      actorId,
      action: 'workspace.remove_member',
      entityType: 'workspace',
      entityId: workspaceId,
      metadata: { removedUserId: memberUserId },
    });

    return { removed: true };
  }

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
    if (tool.status !== 'LIVE') {
      throw new ForbiddenException(`Tool '${params.toolSlug}' is currently disabled.`);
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

  async listUserSupportTickets(userId: string) {
    return this.prisma.supportTicket.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
  }

  async createUserSupportTicket(params: {
    readonly userId: string;
    readonly email: string;
    readonly subject: string;
    readonly message: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const ticket = await tx.supportTicket.create({
        data: {
          userId: params.userId,
          email: params.email,
          subject: params.subject.trim(),
          message: params.message.trim(),
          status: 'OPEN',
        },
      });
      await tx.supportMessage.create({
        data: {
          ticketId: ticket.id,
          senderRole: 'USER',
          senderId: params.userId,
          body: params.message.trim(),
        },
      });
      return ticket;
    });
  }

  async replyUserSupportTicket(params: {
    readonly userId: string;
    readonly ticketId: string;
    readonly body: string;
  }) {
    const ticket = await this.prisma.supportTicket.findFirst({
      where: { id: params.ticketId, userId: params.userId },
    });
    if (!ticket) throw new NotFoundException('Support ticket not found.');
    return this.prisma.$transaction(async (tx) => {
      const msg = await tx.supportMessage.create({
        data: {
          ticketId: ticket.id,
          senderRole: 'USER',
          senderId: params.userId,
          body: params.body.trim(),
        },
      });
      if (ticket.status === 'RESOLVED') {
        await tx.supportTicket.update({
          where: { id: ticket.id },
          data: { status: 'OPEN' },
        });
      }
      return msg;
    });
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
    if (tool.status !== 'LIVE') {
      throw new ForbiddenException(`Tool '${params.toolSlug}' is currently disabled.`);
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
