import { describe, expect, it, vi } from 'vitest';
import { AiOrchestratorService } from '../ai/ai-orchestrator.service.js';
import { ResendEmailProvider } from '../notifications/email.provider.js';

describe('Phase 3: EmailDeliveryLog runtime wiring (NEW-P2-1)', () => {
  it('records SKIPPED delivery log in non-production when RESEND_API_KEY is unset', async () => {
    const prevKey = process.env.RESEND_API_KEY;
    const prevEnv = process.env.NODE_ENV;
    delete process.env.RESEND_API_KEY;
    vi.stubEnv('NODE_ENV', 'test');

    const createLog = vi.fn().mockResolvedValue({ id: 'log-1' });
    const provider = new ResendEmailProvider(
      undefined,
      { emailDeliveryLog: { create: createLog } } as never,
    );

    try {
      const res = await provider.send({
        to: 'user@example.com',
        subject: 'Welcome',
        html: '<p>Hello</p>',
      });
      expect(res.messageId).toMatch(/^dev-/);
      expect(createLog).toHaveBeenCalledTimes(1);
      expect(createLog).toHaveBeenCalledWith({
        data: expect.objectContaining({
          provider: 'RESEND',
          toEmail: 'user@example.com',
          subject: 'Welcome',
          status: 'SKIPPED',
          messageId: res.messageId,
        }),
      });
    } finally {
      vi.unstubAllEnvs();
      if (prevKey !== undefined) process.env.RESEND_API_KEY = prevKey;
      else delete process.env.RESEND_API_KEY;
      if (prevEnv !== undefined) vi.stubEnv('NODE_ENV', prevEnv);
    }
  });

  it('does not throw when emailDeliveryLog.create fails (best-effort)', async () => {
    const prevKey = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
    vi.stubEnv('NODE_ENV', 'test');

    const provider = new ResendEmailProvider(
      undefined,
      { emailDeliveryLog: { create: vi.fn().mockRejectedValue(new Error('DB down')) } } as never,
    );

    try {
      const res = await provider.send({
        to: 'user@example.com',
        subject: 'Resilient',
        html: '<p>Ok</p>',
      });
      expect(res.messageId).toMatch(/^dev-/);
    } finally {
      vi.unstubAllEnvs();
      if (prevKey !== undefined) process.env.RESEND_API_KEY = prevKey;
      else delete process.env.RESEND_API_KEY;
    }
  });

  it('records FAILED delivery log in production when RESEND_API_KEY is missing', async () => {
    const prevKey = process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_KEY;
    vi.stubEnv('NODE_ENV', 'production');

    const createLog = vi.fn().mockResolvedValue({ id: 'log-fail' });
    const provider = new ResendEmailProvider(
      undefined,
      { emailDeliveryLog: { create: createLog } } as never,
    );

    try {
      await expect(
        provider.send({
          to: 'user@example.com',
          subject: 'Alert',
          html: '<p>Test</p>',
        }),
      ).rejects.toThrow('RESEND_API_KEY is not configured');

      expect(createLog).toHaveBeenCalledWith({
        data: expect.objectContaining({
          provider: 'RESEND',
          status: 'FAILED',
          error: 'RESEND_API_KEY is not configured',
        }),
      });
    } finally {
      vi.unstubAllEnvs();
      if (prevKey !== undefined) process.env.RESEND_API_KEY = prevKey;
      else delete process.env.RESEND_API_KEY;
    }
  });
});

describe('Phase 3: AiSupportEventLog runtime wiring (NEW-P2-2)', () => {
  it('records SUCCESS event with latencyMs and modelName on AI execution', async () => {
    const createEvent = vi.fn().mockResolvedValue({ id: 'evt-1' });
    const aiProvider = {
      generateStructuredJson: vi.fn().mockResolvedValue({
        model: 'gemini-2.5-flash',
        jsonText: JSON.stringify({ summary: 'ok' }),
        totalTokens: 42,
      }),
    };
    const ledger = {
      reserveCredits: vi.fn(),
      settleCredits: vi.fn(),
      releaseCredits: vi.fn(),
    };
    const orchestrator = new AiOrchestratorService(
      aiProvider as never,
      ledger as never,
      undefined,
      undefined,
      { aiSupportEventLog: { create: createEvent } } as never,
    );

    const res = await orchestrator.runAiTool({
      toolSlug: 'ai-text-summarizer',
      prompt: 'Summarize this short text.',
    });

    expect(res.model).toBe('gemini-2.5-flash');
    expect(createEvent).toHaveBeenCalledTimes(1);
    expect(createEvent).toHaveBeenCalledWith({
      data: expect.objectContaining({
        slotNumber: 1,
        provider: 'GEMINI',
        modelName: 'gemini-2.5-flash',
        status: 'SUCCESS',
        latencyMs: expect.any(Number),
      }),
    });
  });

  it('records FAILED event when AI provider throws and still rethrows', async () => {
    const createEvent = vi.fn().mockResolvedValue({ id: 'evt-fail' });
    const aiProvider = {
      generateStructuredJson: vi.fn().mockRejectedValue(new Error('Upstream timeout')),
    };
    const ledger = {
      reserveCredits: vi.fn(),
      settleCredits: vi.fn(),
      releaseCredits: vi.fn(),
    };
    const orchestrator = new AiOrchestratorService(
      aiProvider as never,
      ledger as never,
      undefined,
      undefined,
      { aiSupportEventLog: { create: createEvent } } as never,
    );

    await expect(
      orchestrator.runAiTool({
        toolSlug: 'ai-text-summarizer',
        prompt: 'Summarize this short text.',
      }),
    ).rejects.toThrow('Upstream timeout');

    expect(createEvent).toHaveBeenCalledTimes(1);
    expect(createEvent).toHaveBeenCalledWith({
      data: expect.objectContaining({
        slotNumber: 1,
        status: 'FAILED',
        error: 'Upstream timeout',
      }),
    });
  });
});
