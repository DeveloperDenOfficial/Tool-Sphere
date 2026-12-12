import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AdminService } from '../admin/admin.service.js';
import { DEFAULT_AI_GOV_VARIANT, SystemSettingsService } from '../admin/system-settings.service.js';
import { AiOrchestratorService } from '../ai/ai-orchestrator.service.js';
import { WorkspaceService } from '../workspace/workspace.service.js';

describe('Phase 6: Vault connection testing & AI Governance', () => {
  it('rejects unsupported vault key names and returns ok:false when unconfigured', async () => {
    const prisma = { cmsPage: { findUnique: vi.fn().mockResolvedValue(null) } };
    const settings = new SystemSettingsService(prisma as never, { record: vi.fn() } as never);

    await expect(settings.testVaultKey('UNKNOWN_KEY', 'admin-1')).rejects.toThrow(BadRequestException);

    const prev = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const res = await settings.testVaultKey('GEMINI_API_KEY', 'admin-1');
      expect(res.ok).toBe(false);
    } finally {
      if (prev !== undefined) process.env.GEMINI_API_KEY = prev;
    }
  });

  it('enforces AI governance maxPromptChars in AiOrchestratorService', async () => {
    const settings = {
      getVariables: vi.fn().mockResolvedValue({ enableAiTools: true }),
      getAiGovernance: vi.fn().mockResolvedValue({
        draft: DEFAULT_AI_GOV_VARIANT,
        published: { ...DEFAULT_AI_GOV_VARIANT, maxPromptChars: 20 },
        previousPublished: null,
        updatedAt: null,
      }),
    };
    const orchestrator = new AiOrchestratorService(
      { generateStructuredJson: vi.fn() } as never,
      {} as never,
      settings as never,
    );

    await expect(
      orchestrator.runAiTool({
        toolSlug: 'ai-text-summarizer',
        prompt: 'This prompt is definitely longer than twenty characters.',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('Phase 7: Monitoring Incidents & Threaded Support Desk', () => {
  it('creates and resolves monitoring incidents with audit logs', async () => {
    const create = vi.fn().mockResolvedValue({ id: 'inc-1', status: 'OPEN' });
    const update = vi.fn().mockResolvedValue({ id: 'inc-1', status: 'RESOLVED' });
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const svc = new AdminService({ monitoringIncident: { create, update } } as never, audit as never);

    const inc = await svc.createIncident({ severity: 'CRITICAL', source: 'api', title: 'High latency' }, 'admin-1');
    expect(inc.status).toBe('OPEN');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'admin.incident_created' }));

    await svc.updateIncidentStatus('inc-1', 'RESOLVED', 'admin-1');
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'RESOLVED', resolvedAt: expect.any(Date) }) }),
    );
  });

  it('supports admin and user threaded support ticket replies', async () => {
    const msgCreate = vi.fn().mockResolvedValue({ id: 'm1', senderRole: 'ADMIN', body: 'Checking now' });
    const ticketUpdate = vi.fn().mockResolvedValue({});
    const adminPrisma = {
      supportTicket: { findUnique: vi.fn().mockResolvedValue({ id: 't1', status: 'OPEN' }), update: ticketUpdate },
      supportMessage: { create: msgCreate },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({ supportMessage: { create: msgCreate }, supportTicket: { update: ticketUpdate } }),
      ),
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const adminSvc = new AdminService(adminPrisma as never, audit as never);

    const reply = await adminSvc.replyToTicket('t1', 'Checking now', 'admin-1');
    expect(reply.senderRole).toBe('ADMIN');
    expect(ticketUpdate).toHaveBeenCalledWith({ where: { id: 't1' }, data: { status: 'IN_PROGRESS' } });

    const userTicketCreate = vi.fn().mockResolvedValue({ id: 't2', status: 'OPEN' });
    const userMsgCreate = vi.fn().mockResolvedValue({ id: 'm2', senderRole: 'USER' });
    const wsPrisma = {
      $transaction: vi.fn().mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn({ supportTicket: { create: userTicketCreate }, supportMessage: { create: userMsgCreate } }),
      ),
    };
    const wsSvc = new WorkspaceService(wsPrisma as never, {} as never, {} as never);
    const created = await wsSvc.createUserSupportTicket({
      userId: 'u1',
      email: 'u1@toolsphere.app',
      subject: 'Need help',
      message: 'Cannot export large PDF.',
    });
    expect(created.id).toBe('t2');
    expect(userMsgCreate).toHaveBeenCalledTimes(1);
  });
});

describe('Phase 8: Per-tool SEO overrides & SEO audit', () => {
  it('flags duplicate titles, short descriptions, and thin categories', async () => {
    const prisma = {
      tool: {
        findMany: vi.fn().mockResolvedValue([
          { id: '1', slug: 't-one', name: 'Same Title', shortDescription: 'Short', seoJson: {} },
          { id: '2', slug: 't-two', name: 'Same Title', shortDescription: 'A sufficiently long tool description for SEO.', seoJson: {} },
        ]),
      },
      category: {
        findMany: vi.fn().mockResolvedValue([
          { slug: 'audio', name: 'Audio', minToolsToShow: 3, _count: { tools: 1 } },
        ]),
      },
    };
    const svc = new AdminService(prisma as never, {} as never);
    const report = await svc.runSeoAudit();
    expect(report.issueCount).toBe(3);
    expect(report.issues.some((i) => i.type === 'ERROR' && i.target === '/tools/t-two')).toBe(true);
    expect(report.issues.some((i) => i.target === '/category/audio')).toBe(true);
  });
});
