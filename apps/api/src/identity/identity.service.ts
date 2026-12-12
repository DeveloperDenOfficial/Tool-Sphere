import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { LoginRequest, RegisterRequest } from '@toolsphere/contracts';
import { SystemSettingsService } from '../admin/system-settings.service.js';
import { AuditService } from '../audit/audit.service.js';
import { EmailProvider } from '../notifications/email.provider.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isAdminMfaBypassEnabled } from './auth.guard.js';
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  generateSessionToken,
  generateTotpSecret,
  hashPassword,
  hashToken,
  timingSafeEqualsString,
  verifyPassword,
  verifyTotpCode,
} from './crypto.utils.js';
import { TurnstileService } from './turnstile.service.js';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

export interface AuthResult {
  readonly rawToken: string;
  readonly expiresAt: Date;
  readonly user: {
    readonly id: string;
    readonly email: string;
    readonly displayName: string;
    readonly personalWorkspaceId: string;
  };
}

@Injectable()
export class IdentityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly turnstile: TurnstileService,
    private readonly emailProvider: EmailProvider,
    private readonly settings?: SystemSettingsService,
  ) {}

  async register(
    input: RegisterRequest,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthResult> {
    if (this.settings) {
      const vars = await this.settings.getVariables();
      if (!vars.allowRegistrations) {
        throw new ForbiddenException('New account registrations are currently paused by an administrator.');
      }
    }

    await this.turnstile.verify(input.turnstileToken, meta.ipAddress);

    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      throw new ConflictException({
        code: 'REGISTRATION_UNAVAILABLE',
        message: 'Unable to complete registration with the provided email.',
      });
    }

    const passwordHash = await hashPassword(input.password);
    const rawToken = generateSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          displayName: input.displayName.trim(),
        },
      });

      const workspace = await tx.workspace.create({
        data: {
          ownerId: user.id,
          name: 'Personal',
          type: 'PERSONAL',
        },
      });

      await tx.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId: user.id,
          role: 'OWNER',
        },
      });

      const creditAccount = await tx.creditAccount.create({
        data: {
          workspaceId: workspace.id,
          availableBalance: 10,
          reservedBalance: 0,
        },
      });

      await tx.creditLedgerEntry.create({
        data: {
          creditAccountId: creditAccount.id,
          entryType: 'GRANT',
          amount: 10,
          idempotencyKey: `signup:${workspace.id}`,
          referenceId: user.id,
          metadataJson: { reason: 'signup_starter_credits' },
        },
      });

      await tx.session.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(rawToken),
          ipAddress: meta.ipAddress ?? null,
          userAgent: meta.userAgent ?? null,
          mfaVerified: false,
          expiresAt,
        },
      });

      return { user, workspace };
    });

    await this.audit.record({
      actorId: created.user.id,
      action: 'auth.register',
      entityType: 'user',
      entityId: created.user.id,
      ipAddress: meta.ipAddress ?? null,
    });

    void this.emailProvider
      .send({
        to: created.user.email,
        subject: 'Welcome to Tool Sphere',
        html: `<p>Hi ${created.user.displayName}, your Tool Sphere account is ready.</p>`,
      })
      .catch(() => undefined);

    return {
      rawToken,
      expiresAt,
      user: {
        id: created.user.id,
        email: created.user.email,
        displayName: created.user.displayName,
        personalWorkspaceId: created.workspace.id,
      },
    };
  }

  async login(
    input: LoginRequest,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthResult> {
    await this.turnstile.verify(input.turnstileToken, meta.ipAddress);

    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { ownedWorkspaces: { where: { type: 'PERSONAL' }, take: 1 } },
    });

    if (!user || !user.passwordHash || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await verifyPassword(user.passwordHash, input.password);
    if (!valid) {
      await this.audit.record({
        actorId: user.id,
        action: 'auth.login_failed',
        entityType: 'user',
        entityId: user.id,
        ipAddress: meta.ipAddress ?? null,
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    const workspace = user.ownedWorkspaces[0];
    if (!workspace) {
      throw new UnauthorizedException('Account workspace not initialized');
    }

    const rawToken = generateSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawToken),
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
        mfaVerified: false,
        expiresAt,
      },
    });

    await this.audit.record({
      actorId: user.id,
      action: 'auth.login',
      entityType: 'user',
      entityId: user.id,
      ipAddress: meta.ipAddress ?? null,
    });

    return {
      rawToken,
      expiresAt,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        personalWorkspaceId: workspace.id,
      },
    };
  }

  async adminLogin(
    input: LoginRequest & {
      readonly totpCode?: string | undefined;
      readonly recoveryCode?: string | undefined;
    },
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthResult> {
    await this.turnstile.verify(input.turnstileToken, meta.ipAddress);

    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        adminUser: true,
        totpCredential: true,
        ownedWorkspaces: { where: { type: 'PERSONAL' }, take: 1 },
      },
    });

    if (!user || !user.passwordHash || !user.isActive || !user.adminUser) {
      throw new UnauthorizedException('Invalid admin credentials');
    }

    const passwordOk = await verifyPassword(user.passwordHash, input.password);
    if (!passwordOk) {
      throw new UnauthorizedException('Invalid admin credentials');
    }

    const bypassMfa = isAdminMfaBypassEnabled();

    if (!bypassMfa) {
      if (!user.totpCredential || !user.totpCredential.verified) {
        throw new UnauthorizedException('Mandatory TOTP MFA is not configured');
      }

      const plainSecret = decryptTotpSecret(user.totpCredential.secretEnc);
      const totpValid = Boolean(input.totpCode && verifyTotpCode(plainSecret, input.totpCode));

      let recoveryValid = false;
      if (!totpValid && input.recoveryCode) {
        const normalizedRecovery = input.recoveryCode.trim().toUpperCase();
        const consumed = await this.prisma.recoveryCode.updateMany({
          where: {
            userId: user.id,
            codeHash: hashToken(normalizedRecovery),
            usedAt: null,
          },
          data: { usedAt: new Date() },
        });
        recoveryValid = consumed.count === 1;
        if (recoveryValid) {
          await this.audit.record({
            actorId: user.id,
            action: 'admin.login_recovery_code_used',
            entityType: 'user',
            entityId: user.id,
            ipAddress: meta.ipAddress ?? null,
          });
        }
      }

      if (!totpValid && !recoveryValid) {
        await this.audit.record({
          actorId: user.id,
          action: 'admin.login_mfa_failed',
          entityType: 'user',
          entityId: user.id,
          ipAddress: meta.ipAddress ?? null,
        });
        throw new UnauthorizedException('Invalid TOTP or recovery verification code');
      }
    }

    const rawToken = generateSessionToken();
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS);

    await this.prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawToken),
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
        mfaVerified: !bypassMfa,
        expiresAt,
      },
    });

    await this.audit.record({
      actorId: user.id,
      action: 'admin.login',
      entityType: 'user',
      entityId: user.id,
      ipAddress: meta.ipAddress ?? null,
    });

    return {
      rawToken,
      expiresAt,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        personalWorkspaceId: user.ownedWorkspaces[0]?.id ?? '',
      },
    };
  }

  async getAdminBootstrapStatus(): Promise<{ readonly needsBootstrap: boolean }> {
    const secretConfigured = Boolean(process.env.ADMIN_BOOTSTRAP_SECRET?.trim());
    if (!secretConfigured) return { needsBootstrap: false };
    const count = await this.prisma.adminUser.count();
    return { needsBootstrap: count === 0 };
  }

  async bootstrapMasterAdmin(
    input: {
      readonly email: string;
      readonly password: string;
      readonly displayName: string;
      readonly bootstrapSecret: string;
    },
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthResult> {
    const configuredSecret = process.env.ADMIN_BOOTSTRAP_SECRET?.trim();
    if (!configuredSecret) {
      await this.audit.record({
        action: 'admin.bootstrap_disabled',
        entityType: 'system',
        ipAddress: meta.ipAddress ?? null,
      });
      throw new ForbiddenException('Admin bootstrap is disabled on this deployment.');
    }

    if (!timingSafeEqualsString(configuredSecret, input.bootstrapSecret.trim())) {
      await this.audit.record({
        action: 'admin.bootstrap_invalid_secret',
        entityType: 'system',
        ipAddress: meta.ipAddress ?? null,
      });
      throw new ForbiddenException('Invalid bootstrap secret.');
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    const passwordHash = await hashPassword(input.password);
    const rawToken = generateSessionToken();
    const expiresAt = new Date(Date.now() + ADMIN_SESSION_TTL_MS);

    const created = await this.prisma.$transaction(
      async (tx) => {
        const existingAdmins = await tx.adminUser.count();
        if (existingAdmins > 0) {
          throw new ForbiddenException('Master admin has already been created.');
        }

        const existingUser = await tx.user.findUnique({ where: { email: normalizedEmail } });
        if (existingUser) {
          throw new ConflictException('An account with this email already exists.');
        }

        const superRole =
          (await tx.role.findUnique({ where: { code: 'SUPER_ADMIN' } })) ??
          (await tx.role.create({ data: { code: 'SUPER_ADMIN', name: 'SUPER ADMIN' } }));

        const user = await tx.user.create({
          data: {
            email: normalizedEmail,
            passwordHash,
            displayName: input.displayName.trim(),
            emailVerified: true,
            isActive: true,
          },
        });

        const workspace = await tx.workspace.create({
          data: {
            name: `${input.displayName.trim()}'s Workspace`,
            type: 'PERSONAL',
            ownerId: user.id,
          },
        });

        await tx.adminUser.create({
          data: {
            userId: user.id,
            roleId: superRole.id,
          },
        });

        await tx.session.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(rawToken),
            ipAddress: meta.ipAddress ?? null,
            userAgent: meta.userAgent ?? null,
            mfaVerified: false,
            expiresAt,
          },
        });

        return { user, workspace };
      },
      { isolationLevel: 'Serializable' },
    );

    await this.audit.record({
      actorId: created.user.id,
      action: 'admin.bootstrap',
      entityType: 'user',
      entityId: created.user.id,
      ipAddress: meta.ipAddress ?? null,
    });

    return {
      rawToken,
      expiresAt,
      user: {
        id: created.user.id,
        email: created.user.email,
        displayName: created.user.displayName,
        personalWorkspaceId: created.workspace.id,
      },
    };
  }

  async enrollTotp(userId: string): Promise<{ readonly secret: string }> {
    const secret = generateTotpSecret();
    const secretEnc = encryptTotpSecret(secret);
    await this.prisma.totpCredential.upsert({
      where: { userId },
      create: { userId, secretEnc, verified: false },
      update: { secretEnc, verified: false },
    });
    await this.audit.record({
      actorId: userId,
      action: 'admin.mfa_enroll_started',
      entityType: 'user',
      entityId: userId,
    });
    return { secret };
  }

  async verifyAndActivateTotp(
    userId: string,
    code: string,
    sessionId?: string,
  ): Promise<{ readonly verified: true; readonly recoveryCodes: readonly string[] }> {
    const cred = await this.prisma.totpCredential.findUnique({ where: { userId } });
    if (!cred) {
      throw new UnauthorizedException('TOTP enrollment has not been started.');
    }
    const plainSecret = decryptTotpSecret(cred.secretEnc);
    if (!verifyTotpCode(plainSecret, code)) {
      await this.audit.record({
        actorId: userId,
        action: 'admin.mfa_verify_failed',
        entityType: 'user',
        entityId: userId,
      });
      throw new UnauthorizedException('Invalid verification code.');
    }

    const recoveryCodes = generateRecoveryCodes(8);
    await this.prisma.$transaction(async (tx) => {
      await tx.totpCredential.update({
        where: { userId },
        data: { verified: true },
      });
      await tx.recoveryCode.deleteMany({ where: { userId } });
      await tx.recoveryCode.createMany({
        data: recoveryCodes.map((c) => ({ userId, codeHash: hashToken(c) })),
      });
      if (sessionId) {
        await tx.session.updateMany({
          where: { id: sessionId, userId, revokedAt: null },
          data: { mfaVerified: true },
        });
      }
    });

    await this.audit.record({
      actorId: userId,
      action: 'admin.mfa_activated',
      entityType: 'user',
      entityId: userId,
    });

    return { verified: true, recoveryCodes };
  }

  async regenerateRecoveryCodes(userId: string): Promise<{ readonly recoveryCodes: readonly string[] }> {
    const cred = await this.prisma.totpCredential.findUnique({ where: { userId } });
    if (!cred?.verified) {
      throw new BadRequestException('Activate TOTP MFA before generating recovery codes.');
    }
    const recoveryCodes = generateRecoveryCodes(8);
    await this.prisma.$transaction(async (tx) => {
      await tx.recoveryCode.deleteMany({ where: { userId } });
      await tx.recoveryCode.createMany({
        data: recoveryCodes.map((c) => ({ userId, codeHash: hashToken(c) })),
      });
    });
    await this.audit.record({
      actorId: userId,
      action: 'admin.mfa_recovery_codes_regenerated',
      entityType: 'user',
      entityId: userId,
    });
    return { recoveryCodes };
  }

  async changeAdminPassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    currentSessionId: string,
  ): Promise<{ readonly updated: true }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true, adminUser: { select: { id: true } } },
    });
    if (!user?.passwordHash || !user.adminUser) {
      throw new UnauthorizedException('Admin account not found.');
    }
    const currentOk = await verifyPassword(user.passwordHash, currentPassword);
    if (!currentOk) {
      throw new UnauthorizedException('Current password is incorrect.');
    }
    if (currentPassword === newPassword) {
      throw new BadRequestException('New password must differ from current password.');
    }
    const nextHash = await hashPassword(newPassword);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: { passwordHash: nextHash },
      });
      await tx.session.updateMany({
        where: { userId, id: { not: currentSessionId }, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    await this.audit.record({
      actorId: userId,
      action: 'admin.password_changed',
      entityType: 'user',
      entityId: userId,
    });
    return { updated: true };
  }

  async updateAdminProfile(
    userId: string,
    displayName: string,
  ): Promise<{ readonly id: string; readonly displayName: string; readonly email: string }> {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { displayName: displayName.trim() },
      select: { id: true, displayName: true, email: true },
    });
    await this.audit.record({
      actorId: userId,
      action: 'admin.profile_updated',
      entityType: 'user',
      entityId: userId,
      metadata: { displayName: updated.displayName },
    });
    return updated;
  }

  async logoutSession(sessionId: string): Promise<void> {
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
  }

  async logoutEverywhere(userId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async listActiveSessions(userId: string) {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, ipAddress: true, userAgent: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeSessionById(userId: string, sessionId: string): Promise<{ readonly revoked: boolean }> {
    const res = await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { revoked: res.count > 0 };
  }

  async exportAccountData(userId: string) {
    const [user, workspaces, savedItems, executions, sessions] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, displayName: true, emailVerified: true, createdAt: true },
      }),
      this.prisma.workspace.findMany({
        where: { ownerId: userId },
        select: { id: true, name: true, type: true, createdAt: true },
      }),
      this.prisma.savedItem.findMany({
        where: { workspace: { ownerId: userId } },
        select: { id: true, title: true, payloadJson: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      this.prisma.toolExecution.findMany({
        where: { workspace: { ownerId: userId } },
        select: { id: true, status: true, createdAt: true, tool: { select: { slug: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      this.listActiveSessions(userId),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      user,
      workspaces,
      savedItems,
      executions,
      activeSessions: sessions,
    };
  }

  async deleteAccount(userId: string): Promise<void> {
    const admin = await this.prisma.adminUser.findUnique({ where: { userId } });
    if (admin) {
      throw new ForbiddenException('Admin accounts must be demoted by a Super Admin before deletion.');
    }
    await this.audit.record({
      actorId: userId,
      action: 'account.deleted',
      entityType: 'user',
      entityId: userId,
    });
    await this.prisma.user.delete({ where: { id: userId } });
  }
}
