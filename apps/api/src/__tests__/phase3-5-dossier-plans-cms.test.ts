import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AdminService } from '../admin/admin.service.js';
import { DEFAULT_BRANDING_CONFIG, SystemSettingsService } from '../admin/system-settings.service.js';
import { BillingController } from '../billing/billing.controller.js';

describe('Phase 3: User Dossier, Admin Notes & Session Revocation', () => {
  it('returns complete user dossier with credit balance, executions, sessions, and notes', async () => {
    const prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'u1',
          email: 'user@toolsphere.app',
          displayName: 'User One',
          emailVerified: true,
          isActive: true,
          accountMode: 'PERSONAL',
          createdAt: new Date(),
          adminUser: null,
          ownedWorkspaces: [{ id: 'ws1', name: 'Personal', type: 'PERSONAL', createdAt: new Date() }],
        }),
      },
      creditAccount: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { availableBalance: 25 } }),
      },
      creditLedgerEntry: {
        findMany: vi.fn().mockResolvedValue([{ id: 'le1', amount: 25, entryType: 'GRANT', referenceId: null, createdAt: new Date() }]),
      },
      subscription: { findMany: vi.fn().mockResolvedValue([]) },
      toolExecution: { findMany: vi.fn().mockResolvedValue([{ id: 'ex1', status: 'COMPLETE' }]) },
      session: { findMany: vi.fn().mockResolvedValue([{ id: 's1', ipAddress: '1.2.3.4' }]) },
      auditLog: { findMany: vi.fn().mockResolvedValue([{ id: 'a1', action: 'user.login' }]) },
      adminNote: { findMany: vi.fn().mockResolvedValue([{ id: 'n1', note: 'Verified' }]) },
    };
    const svc = new AdminService(prisma as never, {} as never);
    const dossier = await svc.getUserDossier('u1');
    expect(dossier.creditBalance).toBe(25);
    expect(dossier.executions).toHaveLength(1);
    expect(dossier.activeSessions).toHaveLength(1);
    expect(dossier.notes).toHaveLength(1);
  });

  it('adds admin note and revokes user sessions with audit logs', async () => {
    const prisma = {
      user: { findUnique: vi.fn().mockResolvedValue({ id: 'u1' }) },
      adminNote: { create: vi.fn().mockResolvedValue({ id: 'n1', note: 'VIP user' }) },
      session: { updateMany: vi.fn().mockResolvedValue({ count: 3 }) },
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const svc = new AdminService(prisma as never, audit as never);

    await svc.addUserNote('u1', 'VIP user', 'admin-1', '127.0.0.1');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'admin.user_note_added' }));

    const res = await svc.revokeUserSessions('u1', 'admin-1', '127.0.0.1');
    expect(res).toEqual({ revokedCount: 3 });
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'admin.user_sessions_revoked' }));
  });
});

describe('Phase 4: Subscriptions pagination & Paddle checkout guard', () => {
  it('paginates subscriptions cleanly', async () => {
    const findMany = vi.fn().mockResolvedValue([{ id: 'sub-1', status: 'ACTIVE' }]);
    const count = vi.fn().mockResolvedValue(12);
    const svc = new AdminService({ subscription: { findMany, count } } as never, {} as never);

    const out = await svc.listSubscriptions(2, 10);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 10, take: 10 }));
    expect(out.total).toBe(12);
  });

  it('fails safely with 503 if Paddle checkout credentials are unconfigured', async () => {
    const prevKey = process.env.PADDLE_API_KEY;
    const prevPrice = process.env.PADDLE_PRO_MONTHLY_PRICE_ID;
    delete process.env.PADDLE_API_KEY;
    delete process.env.PADDLE_PRO_MONTHLY_PRICE_ID;
    try {
      const controller = new BillingController({} as never, {} as never);
      await expect(
        controller.createCheckout(
          { interval: 'monthly' },
          { principal: { personalWorkspaceId: 'ws-1' } } as never,
        ),
      ).rejects.toThrow(ServiceUnavailableException);
    } finally {
      if (prevKey !== undefined) process.env.PADDLE_API_KEY = prevKey;
      if (prevPrice !== undefined) process.env.PADDLE_PRO_MONTHLY_PRICE_ID = prevPrice;
    }
  });
});

describe('Phase 5: CMS Page Revisions, Rollback & Branding Studio', () => {
  it('creates a revision snapshot on update and rolls back cleanly', async () => {
    const revCreate = vi.fn().mockResolvedValue({});
    const pageUpdate = vi.fn().mockResolvedValue({ id: 'p1', title: 'Old Title', bodyMd: 'Old', status: 'PUBLISHED' });
    const prisma = {
      cmsPage: {
        findUnique: vi.fn().mockResolvedValue({ id: 'p1', title: 'Current Title', bodyMd: 'New', status: 'DRAFT' }),
        update: pageUpdate,
      },
      cmsPageRevision: {
        create: revCreate,
        findFirst: vi.fn().mockResolvedValue({ id: 'r1', pageId: 'p1', title: 'Old Title', bodyMd: 'Old', status: 'PUBLISHED' }),
      },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({ cmsPageRevision: { create: revCreate }, cmsPage: { update: pageUpdate } }),
      ),
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const svc = new AdminService(prisma as never, audit as never);

    await svc.updateCmsPage('p1', { title: 'Updated' }, 'admin-1');
    expect(revCreate).toHaveBeenCalledTimes(1);

    const rolled = await svc.rollbackCmsPage('p1', 'r1', 'admin-1');
    expect(rolled.title).toBe('Old Title');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'admin.cms_rolled_back' }));
  });

  it('persists and reads Branding Studio configuration', async () => {
    const upsert = vi.fn().mockResolvedValue({ id: 'cms-brand' });
    const prisma = {
      cmsPage: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert,
      },
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const settings = new SystemSettingsService(prisma as never, audit as never);

    expect(await settings.getBrandingConfig()).toEqual(DEFAULT_BRANDING_CONFIG);

    const updated = await settings.updateBrandingConfig(
      { ...DEFAULT_BRANDING_CONFIG, brandName: 'Tool Sphere Pro' },
      'admin-1',
    );
    expect(updated.brandName).toBe('Tool Sphere Pro');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'settings.branding_updated' }));
  });
});
