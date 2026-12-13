import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { AiGovernanceController } from '../admin/ai-governance.controller.js';
import { LanguagesAdminController } from '../admin/languages.controller.js';
import { MonitoringConfigController } from '../admin/monitoring-config.controller.js';
import { VaultSettingsController } from '../admin/vault-settings.controller.js';
import { CmsBrandingAdminController } from '../cms/cms-branding.controller.js';
import {
  ADMIN_SESSION_COOKIE,
  AdminAuthGuard,
  type AuthenticatedRequest,
  REQUIRE_PERMISSIONS_KEY,
  REQUIRE_ROLES_KEY,
} from '../identity/auth.guard.js';
import { hashToken } from '../identity/crypto.utils.js';
import { SeoAdminController } from '../seo/seo-admin.controller.js';

function getRoles(ctrl: object, method: string): string[] | undefined {
  const fn = (ctrl as Record<string, unknown>)[method] as object;
  return Reflect.getMetadata(REQUIRE_ROLES_KEY, fn) as string[] | undefined;
}

function getPerms(ctrl: object, method: string): string[] | undefined {
  const fn = (ctrl as Record<string, unknown>)[method] as object;
  return Reflect.getMetadata(REQUIRE_PERMISSIONS_KEY, fn) as string[] | undefined;
}

function makeGuard(sessionUser: {
  roleCode: string;
  permissions: string[];
  mfaVerified?: boolean;
} | null) {
  const rawToken = 'valid-admin-token';
  const prisma = {
    session: {
      findUnique: vi.fn().mockImplementation(async ({ where }: { where: { tokenHash: string } }) => {
        if (!sessionUser || where.tokenHash !== hashToken(rawToken)) return null;
        return {
          id: 'sess-1',
          revokedAt: null,
          expiresAt: new Date(Date.now() + 60_000),
          mfaVerified: sessionUser.mfaVerified ?? true,
          user: {
            id: 'user-1',
            email: 'admin@toolsphere.app',
            displayName: 'Admin',
            isActive: true,
            ownedWorkspaces: [{ id: 'ws-1' }],
            totpCredential: { verified: true },
            adminUser: {
              role: {
                code: sessionUser.roleCode,
                permissions: sessionUser.permissions.map((code) => ({ permission: { code } })),
              },
            },
          },
        };
      }),
    },
  };
  const guard = new AdminAuthGuard(prisma as never, new Reflector());
  return { guard, rawToken };
}

function makeContext(
  cls: new (...args: never[]) => object,
  handlerName: string,
  opts: { token?: string; method?: string; origin?: string } = {},
) {
  const handler = cls.prototype[handlerName] as (...args: unknown[]) => unknown;
  const req: Record<string, unknown> = {
    method: opts.method ?? 'POST',
    headers: { origin: opts.origin ?? 'http://localhost:3001' },
    cookies: opts.token ? { [ADMIN_SESSION_COOKIE]: opts.token } : {},
  };
  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => handler,
    getClass: () => cls,
  } as never;
}

describe('Phase 1: Endpoint-by-endpoint RBAC metadata lock', () => {
  it('CmsBrandingAdminController has explicit RBAC on every handler', () => {
    const p = CmsBrandingAdminController.prototype;
    expect(getPerms(p, 'getAdminBranding')).toEqual(['view']);
    expect(getRoles(p, 'createUploadUrl')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER']);
    expect(getPerms(p, 'createUploadUrl')).toEqual(['edit']);
    expect(getRoles(p, 'saveDraft')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER']);
    expect(getPerms(p, 'saveDraft')).toEqual(['edit']);
    expect(getRoles(p, 'discardDraft')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER']);
    expect(getPerms(p, 'discardDraft')).toEqual(['edit']);
    expect(getRoles(p, 'publish')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER']);
    expect(getPerms(p, 'publish')).toEqual(['publish']);
  });

  it('MonitoringConfigController has explicit RBAC on every handler', () => {
    const p = MonitoringConfigController.prototype;
    expect(getPerms(p, 'getSystemHealth')).toEqual(['view']);
    expect(getPerms(p, 'getAlertConfig')).toEqual(['view']);
    expect(getRoles(p, 'updateAlertConfig')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN']);
    expect(getPerms(p, 'updateAlertConfig')).toEqual(['configure']);
  });

  it('VaultSettingsController has explicit RBAC on every handler', () => {
    const p = VaultSettingsController.prototype;
    expect(getPerms(p, 'listVariables')).toEqual(['view']);
    expect(getPerms(p, 'listEmailDeliveryLogs')).toEqual(['view']);
    expect(getRoles(p, 'upsertVariable')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN']);
    expect(getPerms(p, 'upsertVariable')).toEqual(['configure']);
    expect(getRoles(p, 'deleteVariable')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN']);
    expect(getPerms(p, 'deleteVariable')).toEqual(['configure']);
  });

  it('LanguagesAdminController has explicit RBAC on every handler', () => {
    const p = LanguagesAdminController.prototype;
    expect(getPerms(p, 'listPacks')).toEqual(['view']);
    expect(getPerms(p, 'listEntries')).toEqual(['view']);
    expect(getRoles(p, 'upsertPack')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER']);
    expect(getPerms(p, 'upsertPack')).toEqual(['configure']);
    expect(getRoles(p, 'togglePack')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER']);
    expect(getPerms(p, 'togglePack')).toEqual(['configure']);
    expect(getRoles(p, 'deletePack')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN']);
    expect(getPerms(p, 'deletePack')).toEqual(['delete']);
    expect(getRoles(p, 'upsertEntry')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN', 'CONTENT_MANAGER']);
    expect(getPerms(p, 'upsertEntry')).toEqual(['edit']);
  });

  it('AiGovernanceController has explicit RBAC on every handler', () => {
    const p = AiGovernanceController.prototype;
    expect(getPerms(p, 'getOverview')).toEqual(['view']);
    expect(getPerms(p, 'listEvents')).toEqual(['view']);
    expect(getRoles(p, 'upsertSlot')).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN']);
    expect(getPerms(p, 'upsertSlot')).toEqual(['configure']);
  });

  it('SeoAdminController has explicit RBAC on every single handler', () => {
    const p = SeoAdminController.prototype;
    const readMethods = [
      'getOverview',
      'getStatus',
      'getContentCoverage',
      'listRoutes',
      'listRedirects',
      'listKeywords',
      'listEntityOverrides',
      'getTechnical',
      'listAuditRuns',
      'listRevisions',
      'listIntegrations',
      'getAiVisibilityReport',
    ];
    for (const m of readMethods) {
      expect(getPerms(p, m), `GET ${m} perms`).toEqual(['view']);
    }

    const contentEditMethods = [
      'upsertRoute',
      'upsertRedirect',
      'upsertKeyword',
      'upsertEntityOverride',
      'runAudit',
      'inspectUrl',
      'submitSitemap',
      'submitIndexNow',
      'researchKeywords',
      'runAiDiagnostics',
    ];
    for (const m of contentEditMethods) {
      expect(getRoles(p, m), `edit ${m} roles`).toEqual([
        'SUPER_ADMIN',
        'PLATFORM_ADMIN',
        'CONTENT_MANAGER',
      ]);
      expect(getPerms(p, m), `edit ${m} perms`).toEqual(['edit']);
    }

    const contentDeleteMethods = [
      'deleteRoute',
      'deleteRedirect',
      'deleteKeyword',
      'deleteEntityOverride',
    ];
    for (const m of contentDeleteMethods) {
      expect(getRoles(p, m), `delete ${m} roles`).toEqual([
        'SUPER_ADMIN',
        'PLATFORM_ADMIN',
        'CONTENT_MANAGER',
      ]);
      expect(getPerms(p, m), `delete ${m} perms`).toEqual(['delete']);
    }

    expect(getRoles(p, 'updateTechnical')).toEqual([
      'SUPER_ADMIN',
      'PLATFORM_ADMIN',
      'CONTENT_MANAGER',
    ]);
    expect(getPerms(p, 'updateTechnical')).toEqual(['configure']);

    const platformIntegrationMethods = [
      'connectIntegration',
      'syncIntegration',
      'disconnectIntegration',
      'connectAdvanced',
    ];
    for (const m of platformIntegrationMethods) {
      expect(getRoles(p, m), `integration ${m} roles`).toEqual(['SUPER_ADMIN', 'PLATFORM_ADMIN']);
      expect(getPerms(p, m), `integration ${m} perms`).toEqual(['configure']);
    }

    expect(getRoles(p, 'setPublishingPause')).toEqual(['SUPER_ADMIN']);
    expect(getPerms(p, 'setPublishingPause')).toEqual(['configure']);
    expect(getRoles(p, 'restoreLkg')).toEqual(['SUPER_ADMIN']);
    expect(getPerms(p, 'restoreLkg')).toEqual(['configure']);
  });
});

describe('Phase 1: AdminAuthGuard runtime 401 / 403 / allow checks', () => {
  it('returns 401 when unauthenticated', async () => {
    const { guard } = makeGuard(null);
    await expect(
      guard.canActivate(makeContext(MonitoringConfigController, 'getSystemHealth', { method: 'GET' })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('allows SUPPORT (view) on read endpoints and rejects 403 on mutations', async () => {
    const { guard, rawToken } = makeGuard({ roleCode: 'SUPPORT', permissions: ['view'] });

    await expect(
      guard.canActivate(
        makeContext(SeoAdminController, 'getOverview', { method: 'GET', token: rawToken }),
      ),
    ).resolves.toBe(true);

    await expect(
      guard.canActivate(
        makeContext(MonitoringConfigController, 'updateAlertConfig', {
          method: 'PUT',
          token: rawToken,
        }),
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      guard.canActivate(
        makeContext(CmsBrandingAdminController, 'publish', { method: 'PUT', token: rawToken }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('blocks CONTENT_MANAGER from platform & SUPER_ADMIN endpoints with 403', async () => {
    const { guard, rawToken } = makeGuard({
      roleCode: 'CONTENT_MANAGER',
      permissions: ['view', 'edit', 'publish', 'delete', 'configure'],
    });

    await expect(
      guard.canActivate(
        makeContext(CmsBrandingAdminController, 'saveDraft', { method: 'PUT', token: rawToken }),
      ),
    ).resolves.toBe(true);

    await expect(
      guard.canActivate(
        makeContext(VaultSettingsController, 'upsertVariable', { method: 'PUT', token: rawToken }),
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      guard.canActivate(
        makeContext(AiGovernanceController, 'upsertSlot', { method: 'PUT', token: rawToken }),
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      guard.canActivate(
        makeContext(SeoAdminController, 'connectIntegration', { method: 'POST', token: rawToken }),
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      guard.canActivate(
        makeContext(LanguagesAdminController, 'deletePack', { method: 'DELETE', token: rawToken }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('blocks PLATFORM_ADMIN from SUPER_ADMIN-only SEO kill-switch endpoints', async () => {
    const { guard, rawToken } = makeGuard({
      roleCode: 'PLATFORM_ADMIN',
      permissions: ['view', 'edit', 'publish', 'delete', 'configure'],
    });

    await expect(
      guard.canActivate(
        makeContext(VaultSettingsController, 'upsertVariable', { method: 'PUT', token: rawToken }),
      ),
    ).resolves.toBe(true);

    await expect(
      guard.canActivate(
        makeContext(SeoAdminController, 'setPublishingPause', { method: 'PUT', token: rawToken }),
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      guard.canActivate(
        makeContext(SeoAdminController, 'restoreLkg', { method: 'POST', token: rawToken }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows SUPER_ADMIN across all protected endpoints', async () => {
    const { guard, rawToken } = makeGuard({
      roleCode: 'SUPER_ADMIN',
      permissions: ['view', 'edit', 'publish', 'delete', 'configure'],
    });

    await expect(
      guard.canActivate(
        makeContext(SeoAdminController, 'setPublishingPause', { method: 'PUT', token: rawToken }),
      ),
    ).resolves.toBe(true);

    await expect(
      guard.canActivate(
        makeContext(SeoAdminController, 'restoreLkg', { method: 'POST', token: rawToken }),
      ),
    ).resolves.toBe(true);
  });
});

describe('Phase 1: CMS Branding script privilege enforcement', () => {
  function makeController() {
    const service = {
      getAdminBranding: vi.fn(),
      getPublicBranding: vi.fn(),
      saveDraft: vi.fn().mockResolvedValue({ ok: true }),
      discardDraft: vi.fn().mockResolvedValue({ ok: true }),
      publish: vi.fn().mockResolvedValue({ ok: true }),
    };
    return { controller: new CmsBrandingAdminController(service as never), service };
  }

  it('rejects non-SUPER_ADMIN saving headerScripts or footerScripts', () => {
    const { controller, service } = makeController();
    const req = { principal: { userId: 'u-1', roleCode: 'CONTENT_MANAGER' } } as AuthenticatedRequest;

    expect(() =>
      controller.saveDraft({ siteName: 'Tool Sphere', headerScripts: '<script>alert(1)</script>' }, req),
    ).toThrow(ForbiddenException);

    expect(() =>
      controller.publish({ siteName: 'Tool Sphere', footerScripts: '<script>console.log(1)</script>' }, req),
    ).toThrow(ForbiddenException);

    expect(service.saveDraft).not.toHaveBeenCalled();
    expect(service.publish).not.toHaveBeenCalled();
  });

  it('allows non-SUPER_ADMIN saving branding without scripts', () => {
    const { controller, service } = makeController();
    const req = { principal: { userId: 'u-1', roleCode: 'CONTENT_MANAGER' } } as AuthenticatedRequest;

    expect(() => controller.saveDraft({ siteName: 'Tool Sphere', headerScripts: '' }, req)).not.toThrow();
    expect(service.saveDraft).toHaveBeenCalledTimes(1);
  });

  it('allows SUPER_ADMIN saving headerScripts and footerScripts', () => {
    const { controller, service } = makeController();
    const req = { principal: { userId: 'u-sa', roleCode: 'SUPER_ADMIN' } } as AuthenticatedRequest;

    expect(() =>
      controller.publish(
        { siteName: 'Tool Sphere', headerScripts: '<!-- analytics -->', footerScripts: '<!-- footer -->' },
        req,
      ),
    ).not.toThrow();
    expect(service.publish).toHaveBeenCalledTimes(1);
  });
});

describe('Phase 1: Admin CSP img-src hardening', () => {
  it('restricts img-src to explicit origins with no bare https: wildcard', () => {
    const configPath = resolve(process.cwd(), '../admin/next.config.ts');
    const source = readFileSync(configPath, 'utf8');

    expect(source).toContain('img-src ${imgSources}');
    expect(source).toContain("'self'");
    expect(source).toContain("'data:'");
    expect(source).toContain("'blob:'");
    expect(source).toContain("'https://toolsphere.app'");
    expect(source).toContain('parseApprovedOrigin(process.env.R2_PUBLIC_URL)');
    expect(source).toContain('parseApprovedOrigin(process.env.NEXT_PUBLIC_ASSET_ORIGIN)');
    expect(source).toContain('parseApprovedOrigin(process.env.NEXT_PUBLIC_SITE_URL)');
    expect(source).toMatch(/parsed\.protocol !== 'https:' && parsed\.protocol !== 'http:'/);
    expect(source).not.toMatch(/img-src[^;]*\shttps:[\s;']/);
    expect(source).not.toMatch(/img-src[^;]*\s\*[\s;']/);
  });
});
