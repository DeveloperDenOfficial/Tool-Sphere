import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AiOrchestratorService } from '../ai/ai-orchestrator.service.js';
import type { AiProvider } from '../ai/ai.provider.js';
import { PaddlePaymentProvider } from '../billing/paddle-payment.provider.js';
import { DeveloperApiService } from '../developer-api/developer-api.service.js';
import type { LedgerService } from '../ledger/ledger.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  generateTotpCode,
  generateTotpSecret,
  hashPassword,
  verifyPassword,
  verifyTotpCode,
} from '../identity/crypto.utils.js';
import { CronController } from '../internal/cron.controller.js';
import { SsrfFetchService } from '../ssrf/ssrf-fetch.service.js';

describe('Identity crypto & TOTP', () => {
  it('hashes and verifies passwords with Argon2id', async () => {
    const hash = await hashPassword('Correct-Horse-Battery-Staple-2026!');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(hash, 'Correct-Horse-Battery-Staple-2026!')).toBe(true);
    expect(await verifyPassword(hash, 'wrong-password')).toBe(false);
  });

  it('generates and verifies RFC 6238 TOTP codes', () => {
    const secret = generateTotpSecret();
    const now = 1_765_000_000_000;
    const code = generateTotpCode(secret, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code, now)).toBe(true);
    expect(verifyTotpCode(secret, '000000', now)).toBe(false);
  });
});

describe('PaddlePaymentProvider webhook verification', () => {
  const prevSecret = process.env.PADDLE_WEBHOOK_SECRET;
  afterEach(() => {
    process.env.PADDLE_WEBHOOK_SECRET = prevSecret;
  });

  it('accepts valid HMAC-SHA256 signatures and rejects tampered/stale ones', async () => {
    process.env.PADDLE_WEBHOOK_SECRET = 'pdl_ntfset_test_secret_123456';
    const provider = new PaddlePaymentProvider();
    const rawBody = JSON.stringify({ event_id: 'evt_123', event_type: 'subscription.activated' });
    const ts = Math.floor(Date.now() / 1000).toString();
    const h1 = createHmac('sha256', process.env.PADDLE_WEBHOOK_SECRET)
      .update(`${ts}:${rawBody}`, 'utf8')
      .digest('hex');

    await expect(provider.verifyWebhookSignature(rawBody, `ts=${ts};h1=${h1}`)).resolves.toBe(true);
    await expect(provider.verifyWebhookSignature(`${rawBody} `, `ts=${ts};h1=${h1}`)).resolves.toBe(false);
    await expect(provider.verifyWebhookSignature(rawBody, `ts=1000000;h1=${h1}`)).resolves.toBe(false);
  });
});

describe('CronController secret guard', () => {
  const prevCron = process.env.CRON_SECRET;
  afterEach(() => {
    process.env.CRON_SECRET = prevCron;
  });

  it('rejects invalid CRON_SECRET and accepts valid secret + payload', async () => {
    process.env.CRON_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef';
    const mockPrisma = {
      storedFile: { findMany: async () => [], delete: async () => ({}) },
      creditLedgerEntry: { findMany: async () => [], findFirst: async () => null },
    };
    const mockStorage = { deleteObject: async () => undefined };
    const mockLedger = { releaseCredits: async () => ({ idempotentReplay: false }) };
    const mockAudit = { record: async () => undefined };
    const controller = new CronController(
      mockPrisma as never,
      mockStorage as never,
      mockLedger as never,
      mockAudit as never,
    );

    await expect(
      controller.runMaintenance('wrong-secret', { tasks: ['cleanup_expired_guest_files'] }),
    ).rejects.toThrow(UnauthorizedException);

    const res = await controller.runMaintenance(process.env.CRON_SECRET, {
      tasks: ['cleanup_expired_guest_files'],
    });
    expect(res.accepted).toBe(true);
    expect(res.tasks).toEqual(['cleanup_expired_guest_files']);
  });
});

describe('SsrfFetchService', () => {
  it('blocks loopback and cloud metadata URLs before making network calls', async () => {
    const service = new SsrfFetchService();
    await expect(service.fetchPublicText('http://127.0.0.1/robots.txt')).rejects.toThrow();
    await expect(service.fetchPublicText('http://169.254.169.254/latest/meta-data')).rejects.toThrow();
  });
});

describe('AiOrchestratorService credit lifecycle', () => {
  it('reserves and settles credits on success, and releases on AI failure', async () => {
    const ledger = {
      reserveCredits: vi.fn().mockResolvedValue({ idempotentReplay: false }),
      settleCredits: vi.fn().mockResolvedValue({ idempotentReplay: false }),
      releaseCredits: vi.fn().mockResolvedValue({ idempotentReplay: false }),
    } as unknown as LedgerService;

    const okProvider: AiProvider = {
      providerName: 'mock',
      generateStructuredJson: vi.fn().mockResolvedValue({
        model: 'gemini-2.5-flash',
        jsonText: JSON.stringify({ summary: 'Concise summary', keyPoints: ['Point 1'] }),
        totalTokens: 42,
      }),
    };

    const orchestrator = new AiOrchestratorService(okProvider, ledger);
    const res = await orchestrator.runAiTool({
      toolSlug: 'ai-text-summarizer',
      prompt: 'Long text to summarize...',
      workspaceId: 'ws-123',
      idempotencyKey: 'req-12345678',
    });

    expect(res.creditCost).toBe(1);
    expect(ledger.reserveCredits).toHaveBeenCalledTimes(1);
    expect(ledger.settleCredits).toHaveBeenCalledTimes(1);
    expect(ledger.releaseCredits).not.toHaveBeenCalled();

    const failProvider: AiProvider = {
      providerName: 'mock',
      generateStructuredJson: vi.fn().mockRejectedValue(new Error('Provider timeout')),
    };
    const failOrchestrator = new AiOrchestratorService(failProvider, ledger);
    await expect(
      failOrchestrator.runAiTool({
        toolSlug: 'ai-text-summarizer',
        prompt: 'Long text to summarize...',
        workspaceId: 'ws-123',
        idempotencyKey: 'req-87654321',
      }),
    ).rejects.toThrow('Provider timeout');

    expect(ledger.releaseCredits).toHaveBeenCalledTimes(1);
  });
});

describe('DeveloperApiService security', () => {
  it('generates hashed ts_live_ API keys and blocks internal webhook URLs', async () => {
    const prisma = {
      apiKey: {
        create: vi.fn().mockImplementation(({ data }: { data: { name: string; keyPrefix: string; scopes: string[] } }) =>
          Promise.resolve({
            id: 'key-1',
            name: data.name,
            keyPrefix: data.keyPrefix,
            scopes: data.scopes,
            createdAt: new Date(),
          }),
        ),
      },
      webhookEndpoint: {
        create: vi.fn(),
      },
    } as unknown as PrismaService;

    const svc = new DeveloperApiService(prisma);
    const created = await svc.createApiKey('ws-1', 'CI Key', ['tools:read']);
    expect(created.secretKey.startsWith('ts_live_')).toBe(true);
    expect(created.keyPrefix).toBe(created.secretKey.slice(0, 14));

    await expect(
      svc.registerWebhook('ws-1', 'http://127.0.0.1:8080/hook', ['execution.completed']),
    ).rejects.toThrow(BadRequestException);
  });
});
