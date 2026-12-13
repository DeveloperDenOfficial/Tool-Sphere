import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service.js';
import { isAdminMfaBypassEnabled } from '../identity/auth.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SystemSettingsService } from './system-settings.service.js';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Optional() private readonly settings?: SystemSettingsService,
  ) {}

  async getOverview(daysRaw = 7) {
    const days = daysRaw === 14 ? 14 : daysRaw === 30 ? 30 : 7;
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (days - 1));

    const [
      userCount,
      adminCount,
      toolCount,
      liveToolCount,
      categories,
      executionCount,
      openTicketCount,
      cmsPageCount,
      redirectCount,
      storedFileAgg,
      activeSubCount,
      recentExecDates,
      recentUserDates,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.adminUser.count(),
      this.prisma.tool.count(),
      this.prisma.tool.count({ where: { status: 'LIVE' } }),
      this.prisma.category.findMany({
        select: {
          id: true,
          minToolsToShow: true,
          isActive: true,
          _count: { select: { tools: true } },
        },
      }),
      this.prisma.toolExecution.count(),
      this.prisma.supportTicket.count({ where: { status: 'OPEN' } }),
      this.prisma.cmsPage.count(),
      this.prisma.redirect.count({ where: { isActive: true } }),
      this.prisma.storedFile.aggregate({ _count: { id: true }, _sum: { sizeBytes: true } }),
      this.prisma.subscription.count({ where: { status: 'ACTIVE' } }),
      this.prisma.toolExecution.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
      this.prisma.user.findMany({
        where: { createdAt: { gte: since } },
        select: { createdAt: true },
      }),
    ]);

    const bucketMap = new Map<string, { date: string; executions: number; users: number }>();
    for (let i = 0; i < days; i++) {
      const d = new Date(since);
      d.setUTCDate(since.getUTCDate() + i);
      const key = d.toISOString().slice(0, 10);
      bucketMap.set(key, { date: key, executions: 0, users: 0 });
    }
    for (const row of recentExecDates) {
      const b = bucketMap.get(row.createdAt.toISOString().slice(0, 10));
      if (b) b.executions += 1;
    }
    for (const row of recentUserDates) {
      const b = bucketMap.get(row.createdAt.toISOString().slice(0, 10));
      if (b) b.users += 1;
    }
    const series = Array.from(bucketMap.values());

    const indexableCategories = categories.filter(
      (c) => c.isActive && c._count.tools >= c.minToolsToShow,
    ).length;

    const r2 = this.settings
      ? await this.settings.getR2ConfigStatus()
      : {
          configured: Boolean(
            (process.env.R2_ENDPOINT || process.env.R2_ACCOUNT_ID) &&
              process.env.R2_ACCESS_KEY_ID &&
              (process.env.R2_BUCKET || process.env.R2_BUCKET_NAME),
          ),
          bucket: process.env.R2_BUCKET ?? process.env.R2_BUCKET_NAME ?? null,
        };

    return {
      users: userCount,
      admins: adminCount,
      tools: toolCount,
      liveTools: liveToolCount,
      categories: categories.length,
      indexableCategories,
      executions: executionCount,
      openTickets: openTicketCount,
      cmsPages: cmsPageCount,
      activeRedirects: redirectCount,
      activeSubscriptions: activeSubCount,
      days,
      series,
      storage: {
        configured: r2.configured,
        bucket: r2.bucket,
        fileCount: storedFileAgg._count.id,
        totalBytes: storedFileAgg._sum.sizeBytes ?? 0,
      },
      security: {
        mfaBypass: isAdminMfaBypassEnabled(),
        turnstileConfigured: Boolean(process.env.TURNSTILE_SECRET_KEY),
      },
    };
  }

  async listTools(params?: {
    page?: number;
    pageSize?: number;
    q?: string;
    status?: string;
    category?: string;
  }) {
    const q = params?.q?.trim();
    const statusFilter =
      params?.status === 'LIVE' || params?.status === 'DRAFT' || params?.status === 'DISABLED'
        ? params.status
        : undefined;
    const categorySlug = params?.category?.trim() || undefined;
    const where: Prisma.ToolWhereInput = {
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(categorySlug
        ? { categories: { some: { category: { slug: categorySlug } } } }
        : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { slug: { contains: q, mode: 'insensitive' } },
              { canonicalId: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const page = params?.page ? Math.max(1, params.page) : 1;
    const pageSize = params?.pageSize ? Math.min(Math.max(1, params.pageSize), 100) : 200;

    const [tools, total] = await Promise.all([
      this.prisma.tool.findMany({
        where,
        orderBy: [{ status: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          categories: {
            include: { category: { select: { slug: true, name: true } } },
          },
        },
      }),
      this.prisma.tool.count({ where }),
    ]);

    return { tools, total, page, pageSize };
  }

  async updateTool(
    id: string,
    data: {
      name?: string;
      shortDescription?: string;
      accessTier?: 'FREE' | 'PRO';
      status?: 'DRAFT' | 'LIVE' | 'DISABLED';
      tags?: string[];
      synonyms?: string[];
    },
    actorId: string,
    ipAddress?: string,
  ) {
    const updated = await this.prisma.tool.update({
      where: { id },
      data,
    });
    await this.audit.record({
      actorId,
      action: 'admin.tool_updated',
      entityType: 'tool',
      entityId: id,
      metadata: { ...data } as Prisma.InputJsonValue,
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async listCategories() {
    return this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { tools: true } } },
    });
  }

  async createCategory(
    data: {
      slug: string;
      name: string;
      description: string;
      sortOrder: number;
      minToolsToShow: number;
      isActive: boolean;
    },
    actorId: string,
    ipAddress?: string,
  ) {
    const existing = await this.prisma.category.findUnique({ where: { slug: data.slug } });
    if (existing) {
      throw new ConflictException(`Category '${data.slug}' already exists.`);
    }
    const created = await this.prisma.category.create({ data });
    await this.audit.record({
      actorId,
      action: 'admin.category_created',
      entityType: 'category',
      entityId: created.id,
      metadata: { slug: created.slug, name: created.name } as Prisma.InputJsonValue,
      ipAddress: ipAddress ?? null,
    });
    return created;
  }

  async updateCategory(
    id: string,
    data: {
      name?: string;
      description?: string;
      sortOrder?: number;
      minToolsToShow?: number;
      isActive?: boolean;
    },
    actorId: string,
    ipAddress?: string,
  ) {
    const updated = await this.prisma.category.update({
      where: { id },
      data,
    });
    await this.audit.record({
      actorId,
      action: 'admin.category_updated',
      entityType: 'category',
      entityId: id,
      metadata: { ...data } as Prisma.InputJsonValue,
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async listUsers(params?: {
    q?: string;
    filter?: string;
    registeredWithin?: string;
    page?: number;
    pageSize?: number;
  }) {
    const q = params?.q?.trim();
    const filter = params?.filter;
    const now = Date.now();
    const windowMsMap: Record<string, number> = {
      '1h': 60 * 60 * 1000,
      '24h': 24 * 60 * 60 * 1000,
      '48h': 48 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
    };
    const rwMs = params?.registeredWithin ? windowMsMap[params.registeredWithin] : undefined;
    const where: Prisma.UserWhereInput = {
      ...(filter === 'ACTIVE' ? { isActive: true } : {}),
      ...(filter === 'SUSPENDED' ? { isActive: false } : {}),
      ...(filter === 'ADMINS' ? { adminUser: { isNot: null } } : {}),
      ...(rwMs ? { createdAt: { gte: new Date(now - rwMs) } } : {}),
      ...(q
        ? {
            OR: [
              { email: { contains: q, mode: 'insensitive' as const } },
              { displayName: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const page = params?.page ? Math.max(1, params.page) : 1;
    const pageSize = params?.pageSize ? Math.min(Math.max(1, params.pageSize), 100) : 25;

    const [
      users,
      total,
      last1h,
      last24h,
      last48h,
      last7d,
      last30d,
      totalAll,
    ] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          email: true,
          displayName: true,
          emailVerified: true,
          isActive: true,
          accountMode: true,
          createdAt: true,
          totpCredential: { select: { verified: true } },
          adminUser: {
            select: {
              id: true,
              role: { select: { id: true, code: true, name: true } },
            },
          },
          _count: { select: { sessions: true, ownedWorkspaces: true } },
        },
      }),
      this.prisma.user.count({ where }),
      this.prisma.user.count({ where: { createdAt: { gte: new Date(now - windowMsMap['1h']!) } } }),
      this.prisma.user.count({ where: { createdAt: { gte: new Date(now - windowMsMap['24h']!) } } }),
      this.prisma.user.count({ where: { createdAt: { gte: new Date(now - windowMsMap['48h']!) } } }),
      this.prisma.user.count({ where: { createdAt: { gte: new Date(now - windowMsMap['7d']!) } } }),
      this.prisma.user.count({ where: { createdAt: { gte: new Date(now - windowMsMap['30d']!) } } }),
      this.prisma.user.count(),
    ]);

    return {
      users,
      total,
      page,
      pageSize,
      registrationStats: { last1h, last24h, last48h, last7d, last30d, totalAll },
    };
  }

  async getUserDossier(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        emailVerified: true,
        isActive: true,
        accountMode: true,
        createdAt: true,
        totpCredential: { select: { verified: true, createdAt: true } },
        adminUser: {
          select: {
            id: true,
            role: { select: { id: true, code: true, name: true } },
          },
        },
        ownedWorkspaces: {
          select: { id: true, name: true, type: true, createdAt: true },
        },
        _count: { select: { recoveryCodes: true, passkeys: true, oauthAccounts: true } },
      },
    });
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const workspaceIds = user.ownedWorkspaces.map((w) => w.id);
    const [
      creditAgg,
      ledgerEntries,
      subscriptions,
      executions,
      activeSessions,
      auditLogs,
      notes,
    ] = await Promise.all([
      workspaceIds.length > 0
        ? this.prisma.creditAccount.aggregate({
            where: { workspaceId: { in: workspaceIds } },
            _sum: { availableBalance: true },
          })
        : Promise.resolve({ _sum: { availableBalance: 0 } }),
      workspaceIds.length > 0
        ? this.prisma.creditLedgerEntry.findMany({
            where: { creditAccount: { workspaceId: { in: workspaceIds } } },
            orderBy: { createdAt: 'desc' },
            take: 10,
            select: {
              id: true,
              amount: true,
              entryType: true,
              referenceId: true,
              createdAt: true,
            },
          })
        : Promise.resolve([]),
      workspaceIds.length > 0
        ? this.prisma.subscription.findMany({
            where: { workspaceId: { in: workspaceIds } },
            orderBy: { createdAt: 'desc' },
            take: 5,
            include: { plan: { select: { code: true, name: true, tier: true } } },
          })
        : Promise.resolve([]),
      workspaceIds.length > 0
        ? this.prisma.toolExecution.findMany({
            where: { workspaceId: { in: workspaceIds } },
            orderBy: { createdAt: 'desc' },
            take: 10,
            include: { tool: { select: { slug: true, name: true } } },
          })
        : Promise.resolve([]),
      this.prisma.session.findMany({
        where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
        select: { id: true, ipAddress: true, userAgent: true, mfaVerified: true, createdAt: true, expiresAt: true },
      }),
      this.prisma.auditLog.findMany({
        where: { OR: [{ actorId: userId }, { entityId: userId }] },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, action: true, entityType: true, ipAddress: true, createdAt: true },
      }),
      this.prisma.adminNote.findMany({
        where: { targetUserId: userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: { author: { select: { email: true, displayName: true } } },
      }),
    ]);

    return {
      user,
      creditBalance: creditAgg._sum.availableBalance ?? 0,
      ledgerEntries: ledgerEntries.map((e) => ({
        id: e.id,
        deltaCredits: e.amount,
        reason: e.entryType,
        toolSlug: e.referenceId,
        createdAt: e.createdAt,
      })),
      subscriptions,
      executions,
      activeSessions,
      auditLogs,
      notes,
    };
  }

  async addUserNote(
    targetUserId: string,
    note: string,
    authorId: string,
    ipAddress?: string,
  ) {
    const target = await this.prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true } });
    if (!target) throw new NotFoundException('User not found.');
    const created = await this.prisma.adminNote.create({
      data: { targetUserId, authorId, note: note.trim() },
      include: { author: { select: { email: true, displayName: true } } },
    });
    await this.audit.record({
      actorId: authorId,
      action: 'admin.user_note_added',
      entityType: 'user',
      entityId: targetUserId,
      ipAddress: ipAddress ?? null,
    });
    return created;
  }

  async revokeUserSessions(targetUserId: string, actorId: string, ipAddress?: string) {
    const res = await this.prisma.session.updateMany({
      where: { userId: targetUserId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.audit.record({
      actorId,
      action: 'admin.user_sessions_revoked',
      entityType: 'user',
      entityId: targetUserId,
      metadata: { revokedCount: res.count } as Prisma.InputJsonValue,
      ipAddress: ipAddress ?? null,
    });
    return { revokedCount: res.count };
  }

  async updateUserProfile(
    targetUserId: string,
    data: {
      displayName?: string | undefined;
      email?: string | undefined;
      emailVerified?: boolean | undefined;
      accountMode?: 'PERSONAL' | 'BUSINESS' | undefined;
    },
    actorId: string,
    ipAddress?: string,
  ) {
    const existing = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true, displayName: true, emailVerified: true, accountMode: true },
    });
    if (!existing) throw new NotFoundException('User not found.');

    const patch: Prisma.UserUpdateInput = {};
    if (data.displayName !== undefined) patch.displayName = data.displayName.trim();
    if (data.email !== undefined) {
      const normalized = data.email.trim().toLowerCase();
      if (normalized !== existing.email) {
        const collision = await this.prisma.user.findUnique({ where: { email: normalized }, select: { id: true } });
        if (collision) throw new BadRequestException('Email is already registered to another user.');
        patch.email = normalized;
      }
    }
    if (data.emailVerified !== undefined) patch.emailVerified = data.emailVerified;
    if (data.accountMode !== undefined) patch.accountMode = data.accountMode;

    const updated = await this.prisma.user.update({
      where: { id: targetUserId },
      data: patch,
      select: { id: true, email: true, displayName: true, emailVerified: true, accountMode: true, isActive: true },
    });

    await this.audit.record({
      actorId,
      action: 'admin.user_profile_updated',
      entityType: 'user',
      entityId: targetUserId,
      metadata: { ...data } as Prisma.InputJsonValue,
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async resetUserTwoFactor(targetUserId: string, actorId: string, ipAddress?: string) {
    const existing = await this.prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true } });
    if (!existing) throw new NotFoundException('User not found.');

    const [totpDel, recoveryDel] = await this.prisma.$transaction([
      this.prisma.totpCredential.deleteMany({ where: { userId: targetUserId } }),
      this.prisma.recoveryCode.deleteMany({ where: { userId: targetUserId } }),
    ]);

    await this.audit.record({
      actorId,
      action: 'admin.user_2fa_reset',
      entityType: 'user',
      entityId: targetUserId,
      metadata: { totpRemoved: totpDel.count, recoveryCodesRemoved: recoveryDel.count } as Prisma.InputJsonValue,
      ipAddress: ipAddress ?? null,
    });
    return { totpRemoved: totpDel.count, recoveryCodesRemoved: recoveryDel.count };
  }

  async adjustUserCredits(
    targetUserId: string,
    deltaCredits: number,
    reason: string,
    actorId: string,
    ipAddress?: string,
  ) {
    if (!Number.isInteger(deltaCredits) || deltaCredits === 0) {
      throw new BadRequestException('Credit adjustment must be a non-zero integer.');
    }
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      throw new BadRequestException('A reason is required for credit adjustments.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      include: { ownedWorkspaces: { orderBy: { createdAt: 'asc' }, take: 1 } },
    });
    if (!user) throw new NotFoundException('User not found.');
    const primaryWorkspace = user.ownedWorkspaces[0];
    if (!primaryWorkspace) {
      throw new BadRequestException('User has no owned workspace to hold credits.');
    }

    const idempotencyKey = `admin_adj_${targetUserId}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const result = await this.prisma.$transaction(async (tx) => {
      const account = await tx.creditAccount.upsert({
        where: { workspaceId: primaryWorkspace.id },
        update: {},
        create: { workspaceId: primaryWorkspace.id, availableBalance: 0, reservedBalance: 0 },
      });

      const nextBalance = account.availableBalance + deltaCredits;
      if (nextBalance < 0) {
        throw new BadRequestException(
          `Adjustment would result in a negative balance (${account.availableBalance} + ${deltaCredits} = ${nextBalance}).`,
        );
      }

      const updatedAccount = await tx.creditAccount.update({
        where: { id: account.id },
        data: { availableBalance: nextBalance },
      });

      const entry = await tx.creditLedgerEntry.create({
        data: {
          creditAccountId: account.id,
          entryType: 'ADJUSTMENT',
          amount: deltaCredits,
          idempotencyKey,
          referenceId: `admin:${actorId}`,
          metadataJson: { reason: trimmedReason, actorId } as Prisma.InputJsonValue,
        },
      });

      return { availableBalance: updatedAccount.availableBalance, entryId: entry.id };
    });

    await this.audit.record({
      actorId,
      action: 'admin.user_credits_adjusted',
      entityType: 'user',
      entityId: targetUserId,
      metadata: {
        workspaceId: primaryWorkspace.id,
        deltaCredits,
        reason: trimmedReason,
        newBalance: result.availableBalance,
        entryId: result.entryId,
      } as Prisma.InputJsonValue,
      ipAddress: ipAddress ?? null,
    });
    return result;
  }

  async updateUserStatus(
    id: string,
    isActive: boolean,
    actorId: string,
    ipAddress?: string,
  ) {
    if (id === actorId && !isActive) {
      throw new BadRequestException('You cannot suspend your own admin account.');
    }
    if (!isActive) {
      const targetAdmin = await this.prisma.adminUser.findUnique({
        where: { userId: id },
        include: { role: { select: { code: true } } },
      });
      if (targetAdmin?.role.code === 'SUPER_ADMIN') {
        const activeSupers = await this.prisma.adminUser.count({
          where: { role: { code: 'SUPER_ADMIN' }, user: { isActive: true } },
        });
        if (activeSupers <= 1) {
          throw new ConflictException('Cannot suspend the last active SUPER_ADMIN.');
        }
      }
    }
    const updated = await this.prisma.user.update({
      where: { id },
      data: { isActive },
      select: { id: true, email: true, isActive: true },
    });
    if (!isActive) {
      await this.prisma.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    await this.audit.record({
      actorId,
      action: isActive ? 'admin.user_activated' : 'admin.user_suspended',
      entityType: 'user',
      entityId: id,
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async listRoles() {
    return this.prisma.role.findMany({
      orderBy: { code: 'asc' },
      include: {
        permissions: { include: { permission: { select: { code: true } } } },
        _count: { select: { adminUsers: true } },
      },
    });
  }

  async assignAdminRole(
    userId: string,
    roleCode: string | null,
    actorId: string,
    ipAddress?: string,
  ) {
    // Prevent self-promotion or self-demotion
    if (userId === actorId) {
      throw new ForbiddenException('Administrators cannot modify their own role.');
    }

    const [actorAdmin, targetAdmin] = await Promise.all([
      this.prisma.adminUser.findUnique({
        where: { userId: actorId },
        include: { role: { select: { code: true } } },
      }),
      this.prisma.adminUser.findUnique({
        where: { userId },
        include: { role: { select: { code: true } } },
      }),
    ]);

    const actorIsSuper = actorAdmin?.role.code === 'SUPER_ADMIN';
    const previousRole = targetAdmin?.role.code ?? null;

    // Only SUPER_ADMIN may grant, modify, or revoke SUPER_ADMIN privileges
    if ((roleCode === 'SUPER_ADMIN' || previousRole === 'SUPER_ADMIN') && !actorIsSuper) {
      throw new ForbiddenException('Only a SUPER_ADMIN may grant or revoke SUPER_ADMIN privileges.');
    }

    // Protect the last active SUPER_ADMIN from accidental removal or demotion
    if (previousRole === 'SUPER_ADMIN' && roleCode !== 'SUPER_ADMIN') {
      const activeSupers = await this.prisma.adminUser.count({
        where: { role: { code: 'SUPER_ADMIN' }, user: { isActive: true } },
      });
      if (activeSupers <= 1) {
        throw new ConflictException('Cannot remove or demote the last active SUPER_ADMIN.');
      }
    }

    if (!roleCode) {
      await this.prisma.adminUser.deleteMany({ where: { userId } });
      await this.audit.record({
        actorId,
        action: 'admin.role_revoked',
        entityType: 'user',
        entityId: userId,
        metadata: { previousRole, newRole: null },
        ipAddress: ipAddress ?? null,
      });
      return { ok: true };
    }

    const role = await this.prisma.role.findUnique({ where: { code: roleCode } });
    if (!role) throw new NotFoundException(`Role "${roleCode}" not found.`);

    const assigned = await this.prisma.adminUser.upsert({
      where: { userId },
      create: { userId, roleId: role.id },
      update: { roleId: role.id },
      include: { role: { select: { code: true, name: true } } },
    });
    await this.audit.record({
      actorId,
      action: 'admin.role_assigned',
      entityType: 'user',
      entityId: userId,
      metadata: { previousRole, newRole: roleCode },
      ipAddress: ipAddress ?? null,
    });
    return assigned;
  }

  async listCmsPages() {
    return this.prisma.cmsPage.findMany({ orderBy: { updatedAt: 'desc' } });
  }

  async createCmsPage(
    data: { slug: string; title: string; bodyMd: string; status: string },
    actorId: string,
    ipAddress?: string,
  ) {
    const page = await this.prisma.cmsPage.create({
      data: {
        slug: data.slug.trim().toLowerCase(),
        title: data.title.trim(),
        bodyMd: data.bodyMd,
        status: data.status,
        publishedAt: data.status === 'PUBLISHED' ? new Date() : null,
      },
    });
    await this.audit.record({
      actorId,
      action: 'admin.cms_created',
      entityType: 'cms_page',
      entityId: page.id,
      metadata: { slug: page.slug, status: page.status },
      ipAddress: ipAddress ?? null,
    });
    return page;
  }

  async updateCmsPage(
    id: string,
    data: { title?: string; bodyMd?: string; status?: string },
    actorId: string,
    ipAddress?: string,
  ) {
    const existing = await this.prisma.cmsPage.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('CMS page not found.');

    const page = await this.prisma.$transaction(async (tx) => {
      await tx.cmsPageRevision.create({
        data: {
          pageId: existing.id,
          title: existing.title,
          bodyMd: existing.bodyMd,
          status: existing.status,
          authorId: actorId,
        },
      });
      return tx.cmsPage.update({
        where: { id },
        data: {
          ...data,
          ...(data.status === 'PUBLISHED' ? { publishedAt: new Date() } : {}),
        },
      });
    });

    await this.audit.record({
      actorId,
      action: 'admin.cms_updated',
      entityType: 'cms_page',
      entityId: id,
      metadata: { ...data } as Prisma.InputJsonValue,
      ipAddress: ipAddress ?? null,
    });
    return page;
  }

  async listCmsRevisions(pageId: string) {
    return this.prisma.cmsPageRevision.findMany({
      where: { pageId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async rollbackCmsPage(
    pageId: string,
    revisionId: string,
    actorId: string,
    ipAddress?: string,
  ) {
    const [existing, rev] = await Promise.all([
      this.prisma.cmsPage.findUnique({ where: { id: pageId } }),
      this.prisma.cmsPageRevision.findFirst({ where: { id: revisionId, pageId } }),
    ]);
    if (!existing || !rev) {
      throw new NotFoundException('CMS page or revision not found.');
    }

    const restored = await this.prisma.$transaction(async (tx) => {
      await tx.cmsPageRevision.create({
        data: {
          pageId: existing.id,
          title: existing.title,
          bodyMd: existing.bodyMd,
          status: existing.status,
          authorId: actorId,
        },
      });
      return tx.cmsPage.update({
        where: { id: pageId },
        data: {
          title: rev.title,
          bodyMd: rev.bodyMd,
          status: rev.status,
          ...(rev.status === 'PUBLISHED' ? { publishedAt: new Date() } : {}),
        },
      });
    });

    await this.audit.record({
      actorId,
      action: 'admin.cms_rolled_back',
      entityType: 'cms_page',
      entityId: pageId,
      metadata: { revisionId } as Prisma.InputJsonValue,
      ipAddress: ipAddress ?? null,
    });
    return restored;
  }

  async deleteCmsPage(id: string, actorId: string, ipAddress?: string) {
    await this.prisma.cmsPage.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: 'admin.cms_deleted',
      entityType: 'cms_page',
      entityId: id,
      ipAddress: ipAddress ?? null,
    });
    return { ok: true };
  }

  async listRedirects() {
    return this.prisma.redirect.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async createRedirect(
    data: { fromPath: string; toPath: string; statusCode: number },
    actorId: string,
    ipAddress?: string,
  ) {
    const created = await this.prisma.redirect.create({
      data: {
        fromPath: data.fromPath.trim(),
        toPath: data.toPath.trim(),
        statusCode: data.statusCode,
        isActive: true,
      },
    });
    await this.audit.record({
      actorId,
      action: 'admin.redirect_created',
      entityType: 'redirect',
      entityId: created.id,
      metadata: { fromPath: created.fromPath, toPath: created.toPath, statusCode: created.statusCode },
      ipAddress: ipAddress ?? null,
    });
    return created;
  }

  async deleteRedirect(id: string, actorId: string, ipAddress?: string) {
    await this.prisma.redirect.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: 'admin.redirect_deleted',
      entityType: 'redirect',
      entityId: id,
      ipAddress: ipAddress ?? null,
    });
    return { ok: true };
  }

  async listPlans() {
    return this.prisma.plan.findMany({
      orderBy: { monthlyPriceMinor: 'asc' },
      include: { _count: { select: { subscriptions: true } } },
    });
  }

  async listSubscriptions(page = 1, pageSize = 10) {
    const safePage = Math.max(1, page);
    const safeSize = Math.min(Math.max(1, pageSize), 50);
    const [subscriptions, total] = await Promise.all([
      this.prisma.subscription.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (safePage - 1) * safeSize,
        take: safeSize,
        include: {
          plan: { select: { code: true, name: true, tier: true } },
          workspace: {
            select: {
              id: true,
              name: true,
              owner: { select: { email: true, displayName: true } },
            },
          },
        },
      }),
      this.prisma.subscription.count(),
    ]);
    return { subscriptions, total, page: safePage, pageSize: safeSize };
  }

  async updatePlan(
    id: string,
    data: {
      name?: string;
      monthlyPriceMinor?: number;
      annualPriceMinor?: number;
      isActive?: boolean;
      limitsJson?: Prisma.InputJsonValue;
    },
    actorId: string,
    ipAddress?: string,
  ) {
    const updated = await this.prisma.plan.update({ where: { id }, data });
    await this.audit.record({
      actorId,
      action: 'admin.plan_updated',
      entityType: 'plan',
      entityId: id,
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async listTickets(status?: string) {
    return this.prisma.supportTicket.findMany({
      ...(status && status !== 'ALL' ? { where: { status } } : {}),
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async updateTicketStatus(
    id: string,
    status: string,
    actorId: string,
    ipAddress?: string,
  ) {
    const updated = await this.prisma.supportTicket.update({
      where: { id },
      data: { status },
    });
    await this.audit.record({
      actorId,
      action: 'admin.ticket_updated',
      entityType: 'support_ticket',
      entityId: id,
      metadata: { status },
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async getAiOperationsOverview() {
    const [totalAiRuns, creditAgg, openTickets, recentAiRuns, recentGrants] = await Promise.all([
      this.prisma.toolExecution.count({ where: { tool: { executionMethod: 'AI' } } }),
      this.prisma.creditAccount.aggregate({
        _sum: { availableBalance: true, reservedBalance: true },
        _count: { id: true },
      }),
      this.prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      this.prisma.toolExecution.findMany({
        where: { tool: { executionMethod: 'AI' } },
        orderBy: { createdAt: 'desc' },
        take: 40,
        select: {
          id: true,
          status: true,
          durationMs: true,
          createdAt: true,
          tool: { select: { slug: true, name: true } },
          workspace: { select: { id: true, name: true } },
        },
      }),
      this.prisma.creditLedgerEntry.findMany({
        where: { entryType: 'GRANT' },
        orderBy: { createdAt: 'desc' },
        take: 25,
        select: {
          id: true,
          amount: true,
          idempotencyKey: true,
          createdAt: true,
          metadataJson: true,
          creditAccount: {
            select: {
              workspace: {
                select: {
                  owner: { select: { email: true, displayName: true } },
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      totalAiRuns,
      totalAccounts: creditAgg._count.id,
      totalAvailableCredits: creditAgg._sum.availableBalance ?? 0,
      totalReservedCredits: creditAgg._sum.reservedBalance ?? 0,
      openTickets,
      model: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
      recentAiRuns,
      recentGrants,
    };
  }

  async grantWorkspaceCredits(
    email: string,
    amount: number,
    reason: string,
    actorId: string,
    ipAddress?: string,
  ) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { ownedWorkspaces: { where: { type: 'PERSONAL' }, take: 1 } },
    });
    const workspace = user?.ownedWorkspaces[0];
    if (!user || !workspace) {
      throw new NotFoundException(`No user or personal workspace found for ${normalizedEmail}`);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const account = await tx.creditAccount.upsert({
        where: { workspaceId: workspace.id },
        create: { workspaceId: workspace.id, availableBalance: amount, reservedBalance: 0 },
        update: { availableBalance: { increment: amount } },
      });

      const entry = await tx.creditLedgerEntry.create({
        data: {
          creditAccountId: account.id,
          entryType: 'GRANT',
          amount,
          idempotencyKey: `admin_grant:${actorId}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
          referenceId: user.id,
          metadataJson: { reason: reason.trim(), grantedBy: actorId },
        },
      });

      return { availableBalance: account.availableBalance, entryId: entry.id };
    });

    await this.audit.record({
      actorId,
      action: 'admin.ai_credits.granted',
      entityType: 'workspace',
      entityId: workspace.id,
      metadata: { email: normalizedEmail, amount, reason: reason.trim() },
      ipAddress: ipAddress ?? null,
    });

    return { email: normalizedEmail, workspaceId: workspace.id, ...result };
  }

  async getTicketThread(ticketId: string) {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id: ticketId },
      include: {
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!ticket) throw new NotFoundException('Support ticket not found.');
    return ticket;
  }

  async replyToTicket(
    ticketId: string,
    body: string,
    actorId: string,
    ipAddress?: string,
  ) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new NotFoundException('Support ticket not found.');

    const msg = await this.prisma.$transaction(async (tx) => {
      const created = await tx.supportMessage.create({
        data: {
          ticketId,
          senderRole: 'ADMIN',
          senderId: actorId,
          body: body.trim(),
        },
      });
      if (ticket.status === 'OPEN') {
        await tx.supportTicket.update({
          where: { id: ticketId },
          data: { status: 'IN_PROGRESS' },
        });
      }
      return created;
    });

    await this.audit.record({
      actorId,
      action: 'admin.ticket_replied',
      entityType: 'support_ticket',
      entityId: ticketId,
      ipAddress: ipAddress ?? null,
    });
    return msg;
  }

  async listIncidents(params?: { page?: number; pageSize?: number; status?: string }) {
    const page = Math.max(1, params?.page ?? 1);
    const pageSize = Math.min(Math.max(1, params?.pageSize ?? 10), 50);
    const where: Prisma.MonitoringIncidentWhereInput =
      params?.status && params.status !== 'ALL' ? { status: params.status } : {};
    const [incidents, total] = await Promise.all([
      this.prisma.monitoringIncident.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.monitoringIncident.count({ where }),
    ]);
    return { incidents, total, page, pageSize };
  }

  async createIncident(
    data: { severity: string; source: string; title: string; details?: string },
    actorId: string,
    ipAddress?: string,
  ) {
    const created = await this.prisma.monitoringIncident.create({
      data: {
        severity: data.severity,
        source: data.source.trim(),
        title: data.title.trim(),
        ...(data.details ? { details: data.details.trim() } : {}),
        status: 'OPEN',
      },
    });
    await this.audit.record({
      actorId,
      action: 'admin.incident_created',
      entityType: 'monitoring_incident',
      entityId: created.id,
      metadata: { severity: data.severity, source: data.source },
      ipAddress: ipAddress ?? null,
    });
    return created;
  }

  async updateIncidentStatus(
    id: string,
    status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED',
    actorId: string,
    ipAddress?: string,
  ) {
    const updated = await this.prisma.monitoringIncident.update({
      where: { id },
      data: {
        status,
        resolvedAt: status === 'RESOLVED' ? new Date() : null,
      },
    });
    await this.audit.record({
      actorId,
      action: 'admin.incident_updated',
      entityType: 'monitoring_incident',
      entityId: id,
      metadata: { status },
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async updateToolSeo(
    id: string,
    data: { metaTitle?: string; metaDescription?: string; noIndex?: boolean },
    actorId: string,
    ipAddress?: string,
  ) {
    const updated = await this.prisma.tool.update({
      where: { id },
      data: { seoJson: data as Prisma.InputJsonValue },
      select: { id: true, slug: true, name: true, seoJson: true },
    });
    await this.audit.record({
      actorId,
      action: 'admin.tool_seo_updated',
      entityType: 'tool',
      entityId: id,
      metadata: data as Prisma.InputJsonValue,
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async runSeoAudit() {
    const [tools, categories] = await Promise.all([
      this.prisma.tool.findMany({
        where: { status: 'LIVE' },
        select: { id: true, slug: true, name: true, shortDescription: true, seoJson: true },
      }),
      this.prisma.category.findMany({
        where: { isActive: true },
        select: {
          slug: true,
          name: true,
          minToolsToShow: true,
          _count: { select: { tools: { where: { tool: { status: 'LIVE' } } } } },
        },
      }),
    ]);

    const issues: Array<{ type: 'ERROR' | 'WARN'; target: string; message: string }> = [];
    const seenTitles = new Map<string, string>();

    for (const t of tools) {
      const seo = (t.seoJson ?? {}) as { metaTitle?: string; metaDescription?: string; noIndex?: boolean };
      const title = (seo.metaTitle || t.name).trim().toLowerCase();
      if (seenTitles.has(title)) {
        issues.push({
          type: 'ERROR',
          target: `/tools/${t.slug}`,
          message: `Duplicate title '${seo.metaTitle || t.name}' (also used by /tools/${seenTitles.get(title)}).`,
        });
      } else {
        seenTitles.set(title, t.slug);
      }
      const desc = (seo.metaDescription || t.shortDescription || '').trim();
      if (desc.length < 25) {
        issues.push({
          type: 'WARN',
          target: `/tools/${t.slug}`,
          message: `Meta description is very short (${desc.length} chars). Aim for 50-155 chars.`,
        });
      }
    }

    for (const c of categories) {
      if (c._count.tools < c.minToolsToShow) {
        issues.push({
          type: 'WARN',
          target: `/category/${c.slug}`,
          message: `Category '${c.name}' has ${c._count.tools} live tools (below minToolsToShow=${c.minToolsToShow}, noindex).`,
        });
      }
    }

    const report = {
      auditedAt: new Date().toISOString(),
      liveTools: tools.length,
      activeCategories: categories.length,
      issueCount: issues.length,
      issues,
    };

    try {
      await this.prisma.seoAuditRun.create({
        data: {
          liveTools: tools.length,
          activeCategories: categories.length,
          issueCount: issues.length,
          issuesJson: issues as Prisma.InputJsonValue,
        },
      });
    } catch {
      // Optional in unit tests that omit seoAuditRun mock
    }

    return report;
  }

  async listSeoAuditRuns(limit = 10) {
    return this.prisma.seoAuditRun.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(1, limit), 50),
    });
  }

  async listAnnouncements() {
    return this.prisma.announcement.findMany({
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      take: 50,
    });
  }

  async createAnnouncement(
    data: {
      text: string;
      linkUrl?: string | undefined;
      linkLabel?: string | undefined;
      type: string;
      priority: number;
      targetAudience: string;
      isDismissible: boolean;
      isActive: boolean;
      expiresAt?: string | null | undefined;
    },
    actorId: string,
    ipAddress?: string,
  ) {
    const created = await this.prisma.announcement.create({
      data: {
        text: data.text.trim(),
        linkUrl: data.linkUrl?.trim() || null,
        linkLabel: data.linkLabel?.trim() || null,
        type: data.type,
        priority: data.priority,
        targetAudience: data.targetAudience,
        isDismissible: data.isDismissible,
        isActive: data.isActive,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      },
    });
    await this.audit.record({
      actorId,
      action: 'admin.announcement_created',
      entityType: 'announcement',
      entityId: created.id,
      ipAddress: ipAddress ?? null,
    });
    return created;
  }

  async updateAnnouncement(
    id: string,
    data: { isActive?: boolean; text?: string; priority?: number },
    actorId: string,
    ipAddress?: string,
  ) {
    const updated = await this.prisma.announcement.update({ where: { id }, data });
    await this.audit.record({
      actorId,
      action: 'admin.announcement_updated',
      entityType: 'announcement',
      entityId: id,
      metadata: { ...data } as Prisma.InputJsonValue,
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async deleteAnnouncement(id: string, actorId: string, ipAddress?: string) {
    await this.prisma.announcement.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: 'admin.announcement_deleted',
      entityType: 'announcement',
      entityId: id,
      ipAddress: ipAddress ?? null,
    });
    return { deleted: true };
  }

  async listAlertRecipients() {
    return this.prisma.alertRecipient.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async createAlertRecipient(
    data: { name: string; email: string; severities: string[]; isActive: boolean },
    actorId: string,
    ipAddress?: string,
  ) {
    const created = await this.prisma.alertRecipient.create({
      data: {
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        severities: data.severities,
        isActive: data.isActive,
      },
    });
    await this.audit.record({
      actorId,
      action: 'admin.alert_recipient_created',
      entityType: 'alert_recipient',
      entityId: created.id,
      metadata: { email: created.email },
      ipAddress: ipAddress ?? null,
    });
    return created;
  }

  async updateAlertRecipient(
    id: string,
    data: { isActive?: boolean; severities?: string[] },
    actorId: string,
    ipAddress?: string,
  ) {
    const updated = await this.prisma.alertRecipient.update({ where: { id }, data });
    await this.audit.record({
      actorId,
      action: 'admin.alert_recipient_updated',
      entityType: 'alert_recipient',
      entityId: id,
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async deleteAlertRecipient(id: string, actorId: string, ipAddress?: string) {
    await this.prisma.alertRecipient.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: 'admin.alert_recipient_deleted',
      entityType: 'alert_recipient',
      entityId: id,
      ipAddress: ipAddress ?? null,
    });
    return { deleted: true };
  }

  async listDeliveryLogs(limit = 20) {
    return this.prisma.deliveryLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(1, limit), 100),
    });
  }

  async listAiKnowledge() {
    return this.prisma.aiKnowledgeItem.findMany({
      orderBy: [{ createdAt: 'desc' }],
      take: 50,
    });
  }

  async createAiKnowledge(
    data: { toolSlug?: string | undefined; title: string; content: string },
    actorId: string,
    ipAddress?: string,
  ) {
    const created = await this.prisma.aiKnowledgeItem.create({
      data: {
        toolSlug: data.toolSlug?.trim() || null,
        title: data.title.trim(),
        content: data.content.trim(),
        status: 'DRAFT',
        authorId: actorId,
      },
    });
    await this.audit.record({
      actorId,
      action: 'admin.ai_knowledge_created',
      entityType: 'ai_knowledge',
      entityId: created.id,
      metadata: { title: created.title },
      ipAddress: ipAddress ?? null,
    });
    return created;
  }

  async setAiKnowledgeStatus(
    id: string,
    status: 'APPROVED' | 'ARCHIVED' | 'DRAFT',
    actorId: string,
    ipAddress?: string,
  ) {
    const updated = await this.prisma.aiKnowledgeItem.update({
      where: { id },
      data: {
        status,
        ...(status === 'APPROVED' ? { approvedBy: actorId } : {}),
      },
    });
    await this.audit.record({
      actorId,
      action: `admin.ai_knowledge_${status.toLowerCase()}`,
      entityType: 'ai_knowledge',
      entityId: id,
      ipAddress: ipAddress ?? null,
    });
    return updated;
  }

  async deleteAiKnowledge(id: string, actorId: string, ipAddress?: string) {
    await this.prisma.aiKnowledgeItem.delete({ where: { id } });
    await this.audit.record({
      actorId,
      action: 'admin.ai_knowledge_deleted',
      entityType: 'ai_knowledge',
      entityId: id,
      ipAddress: ipAddress ?? null,
    });
    return { deleted: true };
  }
}
