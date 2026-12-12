import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_AI_GOV_VARIANT,
  DEFAULT_BRANDING_CONFIG,
  SystemSettingsService,
} from '../admin/system-settings.service.js';
import { AiOrchestratorService } from '../ai/ai-orchestrator.service.js';
import { AiSandboxController } from '../ai/ai-sandbox.controller.js';
import { EntitlementService } from '../entitlement/entitlement.service.js';

describe('Phase A.1: Branding Studio draft, publish, rollback & audit log', () => {
  it('isolates draft from published until publish, then supports rollback', async () => {
    let bodyMd: string | null = null;
    const prisma = {
      cmsPage: {
        findUnique: vi.fn().mockImplementation(async () =>
          bodyMd ? { id: 'b1', bodyMd, updatedAt: new Date() } : null,
        ),
        upsert: vi.fn().mockImplementation(async ({ create }: { create: { bodyMd: string } }) => {
          bodyMd = create.bodyMd;
          return { id: 'b1', bodyMd, updatedAt: new Date() };
        }),
      },
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const settings = new SystemSettingsService(prisma as never, audit as never);

    await settings.saveBrandingDraft(
      { ...DEFAULT_BRANDING_CONFIG, brandName: 'Draft Brand', accentHex: '#10B981' },
      'admin-1',
      '127.0.0.1',
    );
    expect((await settings.getBrandingConfig()).brandName).toBe('Tool Sphere');

    await settings.publishBranding('admin-1', '127.0.0.1');
    expect((await settings.getBrandingConfig()).brandName).toBe('Draft Brand');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'settings.branding_published' }));

    await settings.rollbackBranding('admin-1', '127.0.0.1');
    expect((await settings.getBrandingConfig()).brandName).toBe('Tool Sphere');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'settings.branding_rolled_back' }));
  });
});

describe('Phase A.2: Runtime upload limits across EntitlementService', () => {
  it('uses Admin Plan limitsJson (maxPdfBytes/maxDailyRuns) and PlatformVariables for FREE & PRO', async () => {
    const prisma = {
      subscription: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            plan: {
              tier: 'PRO',
              limitsJson: { maxPdfBytes: 150 * 1024 * 1024, maxDailyRuns: 750 },
            },
          }),
      },
      toolExecution: { count: vi.fn().mockResolvedValue(3) },
    };
    const settings = {
      getVariables: vi.fn().mockResolvedValue({
        freeMaxUploadMb: 40,
        proMaxUploadMb: 200,
        defaultFreeDailyRuns: 80,
      }),
    };
    const svc = new EntitlementService(prisma as never, settings as never);

    const freeEnt = await svc.getWorkspaceEntitlement('ws-free');
    expect(freeEnt.pdfMaxBytes).toBe(40 * 1024 * 1024);
    expect(freeEnt.dailyServerRunsRemaining).toBe(77);

    const proEnt = await svc.getWorkspaceEntitlement('ws-pro');
    expect(proEnt.pdfMaxBytes).toBe(150 * 1024 * 1024);
    expect(proEnt.dailyServerRunsRemaining).toBe(747);
  });
});

describe('Phase A.3: R2 storage authoritative config & probe', () => {
  it('returns ok:false when R2 credentials are incomplete rather than faking success', async () => {
    const prisma = { cmsPage: { findUnique: vi.fn().mockResolvedValue(null) } };
    const settings = new SystemSettingsService(prisma as never, { record: vi.fn() } as never);
    const prevEndpoint = process.env.R2_ENDPOINT;
    const prevAccount = process.env.R2_ACCOUNT_ID;
    const prevAccess = process.env.R2_ACCESS_KEY_ID;
    delete process.env.R2_ENDPOINT;
    delete process.env.R2_ACCOUNT_ID;
    delete process.env.R2_ACCESS_KEY_ID;
    try {
      const res = await settings.testVaultKey('R2_BUCKET', 'admin-1');
      expect(res.ok).toBe(false);
    } finally {
      if (prevEndpoint !== undefined) process.env.R2_ENDPOINT = prevEndpoint;
      if (prevAccount !== undefined) process.env.R2_ACCOUNT_ID = prevAccount;
      if (prevAccess !== undefined) process.env.R2_ACCESS_KEY_ID = prevAccess;
    }
  });
});

describe('Phase A.4: AI Governance model forwarding & Admin Test Sandbox', () => {
  it('forwards published defaultModel (not draft) to AiProvider', async () => {
    const generateStructuredJson = vi.fn().mockResolvedValue({
      model: 'gemini-2.5-pro',
      jsonText: '{"summary":"ok"}',
      totalTokens: 42,
    });
    const settings = {
      getVariables: vi.fn().mockResolvedValue({ enableAiTools: true }),
      getAiGovernance: vi.fn().mockResolvedValue({
        draft: { ...DEFAULT_AI_GOV_VARIANT, defaultModel: 'gemini-experimental-draft' },
        published: { ...DEFAULT_AI_GOV_VARIANT, defaultModel: 'gemini-2.5-pro' },
        previousPublished: null,
        updatedAt: null,
      }),
    };
    const orchestrator = new AiOrchestratorService(
      { providerName: 'gemini', generateStructuredJson } as never,
      { reserveCredits: vi.fn(), settleCredits: vi.fn(), releaseCredits: vi.fn() } as never,
      settings as never,
    );

    const out = await orchestrator.runAiTool({
      toolSlug: 'ai-text-summarizer',
      prompt: 'Summarize Tool Sphere architecture cleanly.',
    });
    expect(out.model).toBe('gemini-2.5-pro');
    expect(generateStructuredJson).toHaveBeenCalledWith(
      expect.objectContaining({ model: 'gemini-2.5-pro' }),
    );
  });

  it('runs Admin Test Sandbox without deducting user credits and records audit log', async () => {
    const generateStructuredJson = vi.fn().mockResolvedValue({
      model: 'gemini-2.5-pro',
      jsonText: '{"ok":true}',
      totalTokens: 15,
    });
    const settings = {
      getAiGovernance: vi.fn().mockResolvedValue({
        draft: { ...DEFAULT_AI_GOV_VARIANT, defaultModel: 'gemini-2.5-pro' },
        published: DEFAULT_AI_GOV_VARIANT,
        previousPublished: null,
        updatedAt: null,
      }),
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const sandbox = new AiSandboxController(
      { providerName: 'gemini', generateStructuredJson } as never,
      settings as never,
      audit as never,
    );

    const res = await sandbox.runSandboxTest(
      { prompt: 'Test prompt for sandbox' },
      { principal: { userId: 'admin-1' }, ip: '127.0.0.1' } as never,
    );
    expect(res.model).toBe('gemini-2.5-pro');
    expect(res.totalTokens).toBe(15);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'settings.ai_gov_sandbox_tested' }),
    );
  });
});
