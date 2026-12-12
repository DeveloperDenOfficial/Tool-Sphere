import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { LoginRequest, RegisterRequest } from '@toolsphere/contracts';
import { AuditService } from '../audit/audit.service.js';
import { EmailProvider } from '../notifications/email.provider.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  generateSessionToken,
  generateTotpSecret,
  hashPassword,
  hashToken,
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
  ) {}

  async register(
    input: RegisterRequest,
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthResult> {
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

      await tx.creditAccount.create({
        data: {
          workspaceId: workspace.id,
          availableBalance: 0,
          reservedBalance: 0,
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
    input: LoginRequest & { readonly totpCode?: string | undefined },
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

    const bypassMfa = process.env.ADMIN_BYPASS_MFA === 'true';

    if (!bypassMfa) {
      if (!user.totpCredential || !user.totpCredential.verified) {
        throw new UnauthorizedException('Mandatory TOTP MFA is not configured');
      }

      if (!input.totpCode || !verifyTotpCode(user.totpCredential.secretEnc, input.totpCode)) {
        await this.audit.record({
          actorId: user.id,
          action: 'admin.login_mfa_failed',
          entityType: 'user',
          entityId: user.id,
          ipAddress: meta.ipAddress ?? null,
        });
        throw new UnauthorizedException('Invalid TOTP verification code');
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
    const count = await this.prisma.adminUser.count();
    return { needsBootstrap: count === 0 };
  }

  async bootstrapMasterAdmin(
    input: { readonly email: string; readonly password: string; readonly displayName: string },
    meta: { ipAddress?: string; userAgent?: string },
  ): Promise<AuthResult> {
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
    await this.prisma.totpCredential.upsert({
      where: { userId },
      create: { userId, secretEnc: secret, verified: false },
      update: { secretEnc: secret, verified: false },
    });
    return { secret };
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
}
