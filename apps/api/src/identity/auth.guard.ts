import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashToken } from './crypto.utils.js';

export const WEB_SESSION_COOKIE = 'ts_session';
export const ADMIN_SESSION_COOKIE = '__Host-ts_admin_session';
export const WB_HINT_COOKIE = 'ts_wb_hint';

export interface AuthenticatedPrincipal {
  readonly userId: string;
  readonly sessionId: string;
  readonly email: string;
  readonly displayName: string;
  readonly personalWorkspaceId: string;
  readonly mfaVerified: boolean;
  readonly roleCode?: string;
  readonly permissions?: readonly string[];
}

export interface AuthenticatedRequest extends Request {
  principal?: AuthenticatedPrincipal;
}

export const REQUIRE_PERMISSIONS_KEY = 'require_permissions';
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(REQUIRE_PERMISSIONS_KEY, permissions);

export const REQUIRE_ROLES_KEY = 'require_roles';
export const RequireRoles = (...roles: string[]) => SetMetadata(REQUIRE_ROLES_KEY, roles);

export function isAdminMfaBypassEnabled(): boolean {
  if (process.env.ADMIN_BYPASS_MFA !== 'true') return false;
  if (process.env.NODE_ENV === 'production') {
    return process.env.ALLOW_PROD_MFA_BYPASS === 'true';
  }
  return true;
}

export const ALLOW_UNVERIFIED_MFA_KEY = 'allow_unverified_mfa';
export const AllowUnverifiedMfa = () => SetMetadata(ALLOW_UNVERIFIED_MFA_KEY, true);

const SAFE_HTTP_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function getAllowedAdminOrigins(): Set<string> {
  const raw =
    process.env.ADMIN_APP_ORIGINS ??
    process.env.ADMIN_ORIGIN ??
    'https://admin.toolsphere.app,https://admin.trustwallet-blockchain.live,http://localhost:3001';
  const corsAdminOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.includes('admin.'));

  return new Set(
    [...raw.split(','), ...corsAdminOrigins]
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => {
        try {
          return new URL(s).origin;
        } catch {
          return s;
        }
      }),
  );
}

function extractRequestOrigin(req: Request): string | null {
  const originHeader = req.headers?.origin;
  if (typeof originHeader === 'string' && originHeader.trim()) {
    try {
      return new URL(originHeader.trim()).origin;
    } catch {
      return null;
    }
  }
  const refererHeader = req.headers?.referer;
  if (typeof refererHeader === 'string' && refererHeader.trim()) {
    try {
      return new URL(refererHeader.trim()).origin;
    } catch {
      return null;
    }
  }
  return null;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const rawToken = req.cookies?.[WEB_SESSION_COOKIE] as string | undefined;
    if (!rawToken) {
      throw new UnauthorizedException('Authentication required');
    }

    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: {
        user: {
          include: {
            ownedWorkspaces: { where: { type: 'PERSONAL' }, take: 1 },
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      !session.user.isActive
    ) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    const personalWorkspace = session.user.ownedWorkspaces[0];
    if (!personalWorkspace) {
      throw new UnauthorizedException('Personal workspace missing');
    }

    req.principal = {
      userId: session.user.id,
      sessionId: session.id,
      email: session.user.email,
      displayName: session.user.displayName,
      personalWorkspaceId: personalWorkspace.id,
      mfaVerified: session.mfaVerified,
    };
    return true;
  }
}

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const method = (req.method ?? 'GET').toUpperCase();
    if (!SAFE_HTTP_METHODS.has(method) && req.headers) {
      const origin = extractRequestOrigin(req);
      const allowed = getAllowedAdminOrigins();
      if (!origin || !allowed.has(origin)) {
        throw new ForbiddenException('Admin mutation requires a verified Admin origin.');
      }
    }

    const rawToken = req.cookies?.[ADMIN_SESSION_COOKIE] as string | undefined;
    if (!rawToken) {
      throw new UnauthorizedException('Admin authentication required');
    }

    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      include: {
        user: {
          include: {
            ownedWorkspaces: { where: { type: 'PERSONAL' }, take: 1 },
            adminUser: {
              include: {
                role: {
                  include: { permissions: { include: { permission: true } } },
                },
              },
            },
            totpCredential: { select: { verified: true } },
          },
        },
      },
    });

    const allowWithoutMfa = isAdminMfaBypassEnabled();
    const allowPendingMfaSetup =
      this.reflector.getAllAndOverride<boolean>(ALLOW_UNVERIFIED_MFA_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) === true;

    const canProceedWithoutMfa =
      allowWithoutMfa ||
      (allowPendingMfaSetup && Boolean(session?.user.adminUser) && session?.user.totpCredential?.verified !== true);

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      !session.user.isActive ||
      !session.user.adminUser ||
      (!canProceedWithoutMfa && !session.mfaVerified)
    ) {
      throw new UnauthorizedException('Admin session required');
    }

    const roleCode = session.user.adminUser.role.code;
    const permissionCodes = session.user.adminUser.role.permissions.map((rp) => rp.permission.code);
    const granted = new Set(permissionCodes);

    const requiredRoles =
      this.reflector.getAllAndOverride<string[]>(REQUIRE_ROLES_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (requiredRoles.length > 0 && !requiredRoles.includes(roleCode)) {
      throw new ForbiddenException(`Admin role ${roleCode} is not authorized for this operation`);
    }

    const requiredPerms =
      this.reflector.getAllAndOverride<string[]>(REQUIRE_PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (requiredPerms.length > 0) {
      for (const perm of requiredPerms) {
        if (!granted.has(perm)) {
          throw new ForbiddenException(`Missing admin permission: ${perm}`);
        }
      }
    }

    const personalWorkspace = session.user.ownedWorkspaces[0];
    req.principal = {
      userId: session.user.id,
      sessionId: session.id,
      email: session.user.email,
      displayName: session.user.displayName,
      personalWorkspaceId: personalWorkspace?.id ?? '',
      mfaVerified: session.mfaVerified,
      roleCode,
      permissions: permissionCodes,
    };
    return true;
  }
}
