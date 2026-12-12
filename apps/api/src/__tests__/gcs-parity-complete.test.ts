import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AdminService } from '../admin/admin.service.js';
import {
  DEFAULT_EMAIL_CONFIG,
  DEFAULT_LANGUAGES_CONFIG,
  DEFAULT_TWOFA_POLICY,
  SystemSettingsService,
} from '../admin/system-settings.service.js';
import { IdentityService } from '../identity/identity.service.js';

describe('GCS Parity Complete: Email, Languages & 2FA Policy', () => {
  it('persists email sender config, languages (enforcing default in enabled), and 2FA policy', async () => {
    const upsert = vi.fn().mockResolvedValue({ id: 'cfg-1' });
    const prisma = { cmsPage: { findUnique: vi.fn().mockResolvedValue(null), upsert } };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const settings = new SystemSettingsService(prisma as never, audit as never);

    expect(await settings.getEmailConfig()).toEqual(DEFAULT_EMAIL_CONFIG);
    await settings.updateEmailConfig(
      { provider: 'resend', fromName: 'Tool Sphere Ops', fromEmail: 'ops@toolsphere.app', replyTo: '' },
      'admin-1',
    );
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'settings.email_config_updated' }));

    expect(await settings.getLanguagesConfig()).toEqual(DEFAULT_LANGUAGES_CONFIG);
    await expect(
      settings.updateLanguagesConfig(
        { defaultLocale: 'hi', enabledLocales: ['en', 'es'], allowUserSwitch: true },
        'admin-1',
      ),
    ).rejects.toThrow(BadRequestException);

    expect(await settings.getTwoFaPolicy()).toEqual(DEFAULT_TWOFA_POLICY);
    await settings.updateTwoFaPolicy(
      { enforceForAllAdmins: true, requireRecoveryCodes: true, maxSessionHours: 12 },
      'admin-1',
    );
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'settings.2fa_policy_updated' }));
  });
});

describe('GCS Parity Complete: Announcements, Alert Recipients & AI Knowledge', () => {
  it('creates, updates, and deletes announcements with audit logs', async () => {
    const prisma = {
      announcement: {
        create: vi.fn().mockResolvedValue({ id: 'ann-1', text: 'Launch', isActive: true }),
        update: vi.fn().mockResolvedValue({ id: 'ann-1', isActive: false }),
        delete: vi.fn().mockResolvedValue({}),
      },
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const svc = new AdminService(prisma as never, audit as never);

    await svc.createAnnouncement(
      { text: 'Launch', type: 'INFO', priority: 10, targetAudience: 'ALL', isDismissible: true, isActive: true },
      'admin-1',
    );
    await svc.updateAnnouncement('ann-1', { isActive: false }, 'admin-1');
    await svc.deleteAnnouncement('ann-1', 'admin-1');
    expect(audit.record).toHaveBeenCalledTimes(3);
  });

  it('manages alert recipients and AI knowledge approval lifecycle', async () => {
    const prisma = {
      alertRecipient: {
        create: vi.fn().mockResolvedValue({ id: 'r1', email: 'ops@toolsphere.app' }),
        delete: vi.fn().mockResolvedValue({}),
      },
      aiKnowledgeItem: {
        create: vi.fn().mockResolvedValue({ id: 'k1', title: 'Style Guide', status: 'DRAFT' }),
        update: vi.fn().mockResolvedValue({ id: 'k1', status: 'APPROVED', approvedBy: 'admin-1' }),
      },
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const svc = new AdminService(prisma as never, audit as never);

    await svc.createAlertRecipient(
      { name: 'Ops', email: 'ops@toolsphere.app', severities: ['CRITICAL'], isActive: true },
      'admin-1',
    );
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'admin.alert_recipient_created' }));

    const item = await svc.createAiKnowledge({ title: 'Style Guide', content: 'Keep answers concise.' }, 'admin-1');
    expect(item.status).toBe('DRAFT');

    const approved = await svc.setAiKnowledgeStatus('k1', 'APPROVED', 'admin-1');
    expect(approved.status).toBe('APPROVED');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'admin.ai_knowledge_approved' }));
  });

  it('updates admin profile displayName and records audit log', async () => {
    const prisma = {
      user: {
        update: vi.fn().mockResolvedValue({ id: 'admin-1', displayName: 'Ops Lead', email: 'root@toolsphere.app' }),
      },
    };
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const identity = new IdentityService(prisma as never, audit as never, {} as never, {} as never);

    const out = await identity.updateAdminProfile('admin-1', 'Ops Lead');
    expect(out.displayName).toBe('Ops Lead');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'admin.profile_updated' }));
  });

  it('injects approved AI knowledge items into AiOrchestratorService systemInstruction', async () => {
    const { AiOrchestratorService } = await import('../ai/ai-orchestrator.service.js');
    const generateStructuredJson = vi.fn().mockResolvedValue({
      model: 'gemini-2.5-flash',
      jsonText: '{"summary":"ok"}',
      totalTokens: 12,
    });
    const prisma = {
      aiKnowledgeItem: {
        findMany: vi.fn().mockResolvedValue([
          { title: 'Brand Tone', content: 'Always respond in crisp bullet points.' },
        ]),
      },
    };
    const orchestrator = new AiOrchestratorService(
      { providerName: 'gemini', generateStructuredJson } as never,
      { reserveCredits: vi.fn(), settleCredits: vi.fn(), releaseCredits: vi.fn() } as never,
      undefined,
      undefined,
      prisma as never,
    );
    await orchestrator.runAiTool({
      toolSlug: 'ai-text-summarizer',
      prompt: 'Summarize this text cleanly.',
    });
    expect(generateStructuredJson).toHaveBeenCalledWith(
      expect.objectContaining({
        systemInstruction: expect.stringContaining('Always respond in crisp bullet points.'),
      }),
    );
  });
});
