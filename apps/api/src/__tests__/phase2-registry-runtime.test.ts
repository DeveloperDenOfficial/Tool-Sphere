import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AdminService } from '../admin/admin.service.js';
import { AiOrchestratorService } from '../ai/ai-orchestrator.service.js';
import { ToolRegistryService } from '../tool-registry/tool-registry.service.js';
import { WorkspaceService } from '../workspace/workspace.service.js';

describe('Phase 2: ToolRegistryService runtime gate', () => {
  it('blocks DISABLED or DRAFT tools and inactive-category tools', async () => {
    const findUnique = vi
      .fn()
      .mockResolvedValueOnce({ status: 'DISABLED', categories: [{ category: { isActive: true } }] })
      .mockResolvedValueOnce({ status: 'DRAFT', categories: [{ category: { isActive: true } }] })
      .mockResolvedValueOnce({ status: 'LIVE', categories: [{ category: { isActive: false } }] })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ status: 'LIVE', categories: [{ category: { isActive: true } }] });

    const svc = new ToolRegistryService({ tool: { findUnique } } as never);

    await expect(svc.assertToolLive('ai-summarizer')).rejects.toThrow(ForbiddenException);
    await expect(svc.assertToolLive('ai-summarizer')).rejects.toThrow(ForbiddenException);
    await expect(svc.assertToolLive('ai-summarizer')).rejects.toThrow(ForbiddenException);
    await expect(svc.assertToolLive('missing-tool')).rejects.toThrow(NotFoundException);
    await expect(svc.assertToolLive('ai-summarizer')).resolves.toBeUndefined();
  });

  it('blocks category runtime when zero live tools exist in active category', async () => {
    const count = vi.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(2);
    const svc = new ToolRegistryService({ tool: { count } } as never);

    await expect(svc.assertCategoryOrToolLive({ categorySlug: 'seo' })).rejects.toThrow(ForbiddenException);
    await expect(svc.assertCategoryOrToolLive({ categorySlug: 'seo' })).resolves.toBeUndefined();
  });
});

describe('Phase 2: AiOrchestratorService & WorkspaceService enforce LIVE status', () => {
  it('rejects DISABLED AI tool before reserving credits or calling provider', async () => {
    const aiProvider = { generateText: vi.fn() };
    const ledger = { reserveCredits: vi.fn() };
    const toolRegistry = {
      assertToolLive: vi.fn().mockRejectedValue(new ForbiddenException('Tool disabled')),
    };
    const orchestrator = new AiOrchestratorService(
      aiProvider as never,
      ledger as never,
      undefined,
      toolRegistry as never,
    );

    await expect(
      orchestrator.runAiTool({ toolSlug: 'ai-text-summarizer', prompt: 'Summarize this text please.' }),
    ).rejects.toThrow(ForbiddenException);
    expect(ledger.reserveCredits).not.toHaveBeenCalled();
    expect(aiProvider.generateText).not.toHaveBeenCalled();
  });

  it('rejects WorkspaceService.recordExecution when tool is DISABLED', async () => {
    const prisma = {
      tool: { findUnique: vi.fn().mockResolvedValue({ id: 't1', status: 'DISABLED' }) },
      runInTenantContext: vi.fn(),
    };
    const svc = new WorkspaceService(prisma as never, {} as never, {} as never);

    await expect(
      svc.recordExecution({
        workspaceId: 'ws-1',
        ownerId: 'u-1',
        toolSlug: 'merge-pdf',
        status: 'COMPLETE',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.runInTenantContext).not.toHaveBeenCalled();
  });
});

describe('Phase 2: AdminService tool pagination & category creation', () => {
  it('paginates and filters tools server-side', async () => {
    const findMany = vi.fn().mockResolvedValue([{ id: 't1', name: 'Merge PDF' }]);
    const count = vi.fn().mockResolvedValue(24);
    const svc = new AdminService({ tool: { findMany, count } } as never, {} as never);

    const res = await svc.listTools({ page: 2, pageSize: 10, status: 'LIVE', category: 'pdf', q: 'merge' });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 10, take: 10 }),
    );
    expect(res).toEqual({
      tools: [{ id: 't1', name: 'Merge PDF' }],
      total: 24,
      page: 2,
      pageSize: 10,
    });
  });

  it('creates category with audit log and rejects duplicate slugs', async () => {
    const findUnique = vi.fn().mockResolvedValueOnce({ id: 'c1' }).mockResolvedValueOnce(null);
    const create = vi.fn().mockResolvedValue({ id: 'c2', slug: 'audio', name: 'Audio Tools' });
    const audit = { record: vi.fn().mockResolvedValue(undefined) };
    const svc = new AdminService({ category: { findUnique, create } } as never, audit as never);

    await expect(
      svc.createCategory(
        { slug: 'audio', name: 'Audio Tools', description: 'Audio utilities', sortOrder: 50, minToolsToShow: 1, isActive: true },
        'admin-1',
      ),
    ).rejects.toThrow(ConflictException);

    const created = await svc.createCategory(
      { slug: 'audio', name: 'Audio Tools', description: 'Audio utilities', sortOrder: 50, minToolsToShow: 1, isActive: true },
      'admin-1',
      '127.0.0.1',
    );
    expect(created.slug).toBe('audio');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'admin.category_created' }));
  });
});
