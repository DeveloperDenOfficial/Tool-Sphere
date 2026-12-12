import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { AuditService } from '../audit/audit.service.js';
import { AdminAuthGuard, isAdminMfaBypassEnabled } from '../identity/auth.guard.js';
import { hashPassword } from '../identity/crypto.utils.js';
import { IdentityService } from '../identity/identity.service.js';

describe('Phase 1: AdminAuthGuard RBAC role enforcement & MFA safeguard', () => {
  function makeGuardAndContext(opts: {
    roleCode: string;
    permissions: string[];
    requiredRoles?: string[];
    requiredPerms?: string[];
    mfaVerified?: boolean;
  }) {
    const prisma = {
      session: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'sess-1',
          revokedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
          mfaVerified: opts.mfaVerified ?? true,
          user: {
            id: 'user-1',
            email: 'admin@toolsphere.app',
            displayName: 'Admin',
            isActive: true,
            ownedWorkspaces: [{ id: 'ws-1' }],
            totpCredential: { verified: true },
            adminUser: {
              role: {
                code: opts.roleCode,
                permissions: opts.permissions.map((code) => ({ permission: { code } })),
              },
            },
          },
        }),
      },
    };
    const reflector = {
      getAllAndOverride: vi.fn().mockImplementation((key: string) => {
        if (key === 'require_roles') return opts.requiredRoles ?? [];
        if (key === 'require_permissions') return opts.requiredPerms ?? [];
        if (key === 'allow_unverified_mfa') return false;
        return undefined;
      }),
    } as unknown as Reflector;

    const req: Record<string, unknown> = {
      method: 'PATCH',
      cookies: { '__Host-ts_admin_session': 'raw-token' },
      headers: { origin: 'https://admin.toolsphere.app' },
    };

    const ctx = {
      switchToHttp: () => ({ getRequest: () => req }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as Parameters<AdminAuthGuard['canActivate']>[0];

    const guard = new AdminAuthGuard(prisma as never, reflector);
    return { guard, ctx, req };
  }

  it('blocks SUPPORT role from calling TOOL_MANAGER or SUPER_ADMIN routes', async () => {
    const { guard, ctx } = makeGuardAndContext({
      roleCode: 'SUPPORT',
      permissions: ['view', 'edit'],
      requiredRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'TOOL_MANAGER'],
      requiredPerms: ['edit'],
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('blocks TOOL_MANAGER role from calling vault/role routes', async () => {
    const { guard, ctx } = makeGuardAndContext({
      roleCode: 'TOOL_MANAGER',
      permissions: ['view', 'edit', 'configure'],
      requiredRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN'],
      requiredPerms: ['configure'],
    });
    await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
  });

  it('allows authorized role and attaches roleCode and permissions to req.principal', async () => {
    const { guard, ctx, req } = makeGuardAndContext({
      roleCode: 'TOOL_MANAGER',
      permissions: ['view', 'edit'],
      requiredRoles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'TOOL_MANAGER'],
      requiredPerms: ['edit'],
    });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.principal).toMatchObject({
      userId: 'user-1',
      roleCode: 'TOOL_MANAGER',
      permissions: ['view', 'edit'],
    });
  });

  it('prevents accidental ADMIN_BYPASS_MFA in production unless ALLOW_PROD_MFA_BYPASS=true', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevBypass = process.env.ADMIN_BYPASS_MFA;
    const prevProdBypass = process.env.ALLOW_PROD_MFA_BYPASS;
    try {
      process.env.NODE_ENV = 'production';
      process.env.ADMIN_BYPASS_MFA = 'true';
      delete process.env.ALLOW_PROD_MFA_BYPASS;
      expect(isAdminMfaBypassEnabled()).toBe(false);

      process.env.ALLOW_PROD_MFA_BYPASS = 'true';
      expect(isAdminMfaBypassEnabled()).toBe(true);
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevBypass === undefined) delete process.env.ADMIN_BYPASS_MFA;
      else process.env.ADMIN_BYPASS_MFA = prevBypass;
      if (prevProdBypass === undefined) delete process.env.ALLOW_PROD_MFA_BYPASS;
      else process.env.ALLOW_PROD_MFA_BYPASS = prevProdBypass;
    }
  });
});

describe('Phase 1: Recovery code login, password change & audit pagination', () => {
  it('accepts unused single-use recovery code once and rejects replay', async () => {
    const passwordHash = await hashPassword('StrongAdminPass!2026');
    let consumed = false;
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'admin-1',
          email: 'root@toolsphere.app',
          displayName: 'Master Admin',
          passwordHash,
          isActive: true,
          adminUser: { id: 'au-1' },
          totpCredential: { verified: true, secretEnc: 'v1:unused' },
          ownedWorkspaces: [{ id: 'ws-1' }],
        }),
      },
      recoveryCode: {
        updateMany: vi.fn().mockImplementation(async () => {
          if (consumed) return { count: 0 };
          consumed = true;
          return { count: 1 };
        }),
      },
      session: { create: vi.fn().mockResolvedValue({}) },
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const turnstile = { verify: vi.fn().mockResolvedValue(undefined) };
    const email = { sendMail: vi.fn() };
    const svc = new IdentityService(prisma as never, audit as never, turnstile as never, email as never);

    const prevKey = process.env.TOTP_ENCRYPTION_KEY;
    const prevBypass = process.env.ADMIN_BYPASS_MFA;
    process.env.ADMIN_BYPASS_MFA = 'false';
    process.env.TOTP_ENCRYPTION_KEY = 'test-secret-key-for-totp-encryption-32b';
    // Stub decryptTotpSecret indirectly by passing a valid v1 encrypted secret? Instead, recovery code path
    // runs only when totpCode is omitted, but decryptTotpSecret is still called; use a real encrypted secret.
    const { encryptTotpSecret } = await import('../identity/crypto.utils.js');
    prisma.user.findUnique.mockResolvedValue({
      id: 'admin-1',
      email: 'root@toolsphere.app',
      displayName: 'Master Admin',
      passwordHash,
      isActive: true,
      adminUser: { id: 'au-1' },
      totpCredential: { verified: true, secretEnc: encryptTotpSecret('JBSWY3DPEHPK3PXP') },
      ownedWorkspaces: [{ id: 'ws-1' }],
    });

    try {
      const ok = await svc.adminLogin(
        { email: 'root@toolsphere.app', password: 'StrongAdminPass!2026', recoveryCode: 'ABCDE-12345' },
        { ipAddress: '127.0.0.1' },
      );
      expect(ok.user.id).toBe('admin-1');
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'admin.login_recovery_code_used' }),
      );

      await expect(
        svc.adminLogin(
          { email: 'root@toolsphere.app', password: 'StrongAdminPass!2026', recoveryCode: 'ABCDE-12345' },
          { ipAddress: '127.0.0.1' },
        ),
      ).rejects.toThrow(UnauthorizedException);
    } finally {
      if (prevKey === undefined) delete process.env.TOTP_ENCRYPTION_KEY;
      else process.env.TOTP_ENCRYPTION_KEY = prevKey;
      if (prevBypass === undefined) delete process.env.ADMIN_BYPASS_MFA;
      else process.env.ADMIN_BYPASS_MFA = prevBypass;
    }
  });

  it('revokes other active sessions and records audit log on admin password change', async () => {
    const oldHash = await hashPassword('OldStrongPassword!2026');
    const sessionUpdateMany = vi.fn().mockResolvedValue({ count: 2 });
    const userUpdate = vi.fn().mockResolvedValue({});
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'admin-1',
          passwordHash: oldHash,
          adminUser: { id: 'au-1' },
        }),
        update: userUpdate,
      },
      session: { updateMany: sessionUpdateMany },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({ user: { update: userUpdate }, session: { updateMany: sessionUpdateMany } }),
      ),
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const svc = new IdentityService(prisma as never, audit as never, {} as never, {} as never);

    const res = await svc.changeAdminPassword('admin-1', 'OldStrongPassword!2026', 'NewStrongPassword!2026', 'sess-cur');
    expect(res).toEqual({ updated: true });
    expect(sessionUpdateMany).toHaveBeenCalledWith({
      where: { userId: 'admin-1', id: { not: 'sess-cur' }, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'admin.password_changed' }));
  });

  it('paginates and filters audit logs cleanly', async () => {
    const findMany = vi.fn().mockResolvedValue([{ id: '1', action: 'admin.login' }]);
    const count = vi.fn().mockResolvedValue(15);
    const prisma = { auditLog: { findMany, count } };
    const audit = new AuditService(prisma as never);

    const out = await audit.listPaginated({ page: 2, pageSize: 10, action: 'admin.login' });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 10 }),
    );
    expect(out).toEqual({
      logs: [{ id: '1', action: 'admin.login' }],
      total: 15,
      page: 2,
      pageSize: 10,
    });
  });
});
