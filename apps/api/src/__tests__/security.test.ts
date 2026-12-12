import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { AdminService } from '../admin/admin.service.js';
import { AdminAuthGuard } from '../identity/auth.guard.js';
import {
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  timingSafeEqualsString,
} from '../identity/crypto.utils.js';

describe('Security utilities', () => {
  it('encrypts and decrypts TOTP secrets with AES-256-GCM when key is set', () => {
    const prev = process.env.TOTP_ENCRYPTION_KEY;
    process.env.TOTP_ENCRYPTION_KEY = 'test-secret-key-for-totp-encryption-32b';
    try {
      const secret = 'JBSWY3DPEHPK3PXP';
      const encrypted = encryptTotpSecret(secret);
      expect(encrypted.startsWith('v1:')).toBe(true);
      expect(encrypted).not.toContain(secret);
      expect(decryptTotpSecret(encrypted)).toBe(secret);
    } finally {
      if (prev === undefined) delete process.env.TOTP_ENCRYPTION_KEY;
      else process.env.TOTP_ENCRYPTION_KEY = prev;
    }
  });

  it('generates formatted single-use recovery codes', () => {
    const codes = generateRecoveryCodes(8);
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    for (const c of codes) {
      expect(c).toMatch(/^[A-F0-9]{5}-[A-F0-9]{5}$/);
    }
  });

  it('compares secrets with timing-safe equality', () => {
    expect(timingSafeEqualsString('secret-123456', 'secret-123456')).toBe(true);
    expect(timingSafeEqualsString('secret-123456', 'secret-123457')).toBe(false);
    expect(timingSafeEqualsString('short', 'much-longer')).toBe(false);
  });
});

describe('AdminService role hierarchy protection', () => {
  function makeService(opts: { actorRole: string; targetRole: string | null; activeSuperCount?: number }) {
    const prisma = {
      adminUser: {
        findUnique: vi.fn().mockImplementation(({ where }: { where: { userId: string } }) => {
          if (where.userId === 'actor-1') return { role: { code: opts.actorRole } };
          if (where.userId === 'target-2') {
            return opts.targetRole ? { role: { code: opts.targetRole } } : null;
          }
          return null;
        }),
        count: vi.fn().mockResolvedValue(opts.activeSuperCount ?? 1),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        upsert: vi.fn().mockResolvedValue({}),
      },
      role: { findUnique: vi.fn().mockResolvedValue({ id: 'r1', code: 'SUPPORT' }) },
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    return new AdminService(prisma as never, audit as never);
  }

  it('blocks self-modification of admin role', async () => {
    const service = makeService({ actorRole: 'SUPER_ADMIN', targetRole: 'SUPER_ADMIN' });
    await expect(service.assignAdminRole('actor-1', 'SUPPORT', 'actor-1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('blocks PLATFORM_ADMIN from granting SUPER_ADMIN', async () => {
    const service = makeService({ actorRole: 'PLATFORM_ADMIN', targetRole: 'SUPPORT' });
    await expect(service.assignAdminRole('target-2', 'SUPER_ADMIN', 'actor-1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('blocks PLATFORM_ADMIN from revoking SUPER_ADMIN', async () => {
    const service = makeService({ actorRole: 'PLATFORM_ADMIN', targetRole: 'SUPER_ADMIN' });
    await expect(service.assignAdminRole('target-2', null, 'actor-1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('protects the last active SUPER_ADMIN from demotion', async () => {
    const service = makeService({
      actorRole: 'SUPER_ADMIN',
      targetRole: 'SUPER_ADMIN',
      activeSuperCount: 1,
    });
    await expect(service.assignAdminRole('target-2', 'SUPPORT', 'actor-1')).rejects.toThrow(
      ConflictException,
    );
  });
});

describe('AdminAuthGuard MFA onboarding & strict enforcement', () => {
  function makeGuard(opts: {
    mfaVerified: boolean;
    totpVerified: boolean;
    allowPendingMfaSetup: boolean;
  }) {
    const prisma = {
      session: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'sess-1',
          revokedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
          mfaVerified: opts.mfaVerified,
          user: {
            id: 'user-1',
            email: 'admin@toolsphere.app',
            displayName: 'Master Admin',
            isActive: true,
            ownedWorkspaces: [{ id: 'ws-1' }],
            totpCredential: { verified: opts.totpVerified },
            adminUser: {
              role: {
                permissions: [{ permission: { code: 'configure' } }],
              },
            },
          },
        }),
      },
    };
    const reflector = {
      getAllAndOverride: vi.fn().mockImplementation((key: string) => {
        if (key === 'allow_unverified_mfa') return opts.allowPendingMfaSetup;
        return [];
      }),
    } as unknown as Reflector;

    const req = { cookies: { '__Host-ts_admin_session': 'raw-token' } };
    const ctx = {
      switchToHttp: () => ({ getRequest: () => req }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as never;

    return { guard: new AdminAuthGuard(prisma as never, reflector), ctx, req };
  }

  it('allows freshly bootstrapped admin with unverified MFA onto MFA setup routes', async () => {
    const prev = process.env.ADMIN_BYPASS_MFA;
    process.env.ADMIN_BYPASS_MFA = 'false';
    try {
      const { guard, ctx } = makeGuard({
        mfaVerified: false,
        totpVerified: false,
        allowPendingMfaSetup: true,
      });
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    } finally {
      if (prev === undefined) delete process.env.ADMIN_BYPASS_MFA;
      else process.env.ADMIN_BYPASS_MFA = prev;
    }
  });

  it('blocks unverified MFA session from normal admin routes when bypass is disabled', async () => {
    const prev = process.env.ADMIN_BYPASS_MFA;
    process.env.ADMIN_BYPASS_MFA = 'false';
    try {
      const { guard, ctx } = makeGuard({
        mfaVerified: false,
        totpVerified: false,
        allowPendingMfaSetup: false,
      });
      await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
    } finally {
      if (prev === undefined) delete process.env.ADMIN_BYPASS_MFA;
      else process.env.ADMIN_BYPASS_MFA = prev;
    }
  });

  it('blocks unverified MFA session even on setup route once TOTP is already verified', async () => {
    const prev = process.env.ADMIN_BYPASS_MFA;
    process.env.ADMIN_BYPASS_MFA = 'false';
    try {
      const { guard, ctx } = makeGuard({
        mfaVerified: false,
        totpVerified: true,
        allowPendingMfaSetup: true,
      });
      await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
    } finally {
      if (prev === undefined) delete process.env.ADMIN_BYPASS_MFA;
      else process.env.ADMIN_BYPASS_MFA = prev;
    }
  });

  it('blocks state-changing admin requests from non-admin origins (CSRF isolation)', async () => {
    const prev = process.env.ADMIN_BYPASS_MFA;
    process.env.ADMIN_BYPASS_MFA = 'true';
    try {
      const { guard, ctx, req } = makeGuard({
        mfaVerified: true,
        totpVerified: true,
        allowPendingMfaSetup: false,
      });
      Object.assign(req, {
        method: 'POST',
        headers: { origin: 'https://toolsphere.app' },
      });
      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);

      Object.assign(req, {
        method: 'POST',
        headers: { origin: 'https://admin.toolsphere.app' },
      });
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
    } finally {
      if (prev === undefined) delete process.env.ADMIN_BYPASS_MFA;
      else process.env.ADMIN_BYPASS_MFA = prev;
    }
  });
});
