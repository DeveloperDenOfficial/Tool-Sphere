import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { ToolRegistryService } from '../tool-registry/tool-registry.service.js';

describe('Phase P0 — Registry & Seed Safety', () => {
  it('searchTools defaults to limit >= 200 (never silently truncates at 50)', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const service = new ToolRegistryService({ tool: { findMany } } as never);

    await service.searchTools({});

    expect(findMany).toHaveBeenCalledTimes(1);
    const args = findMany.mock.calls[0]?.[0] as { take: number; skip: number };
    expect(args.take).toBeGreaterThanOrEqual(200);
    expect(args.skip).toBe(0);
  });

  it('searchTools supports bounded pagination with page & limit', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const service = new ToolRegistryService({ tool: { findMany } } as never);

    await service.searchTools({ page: 3, limit: 10 });

    const args = findMany.mock.calls[0]?.[0] as { take: number; skip: number };
    expect(args.take).toBe(10);
    expect(args.skip).toBe(20);
  });

  it('prisma/seed.ts never overwrites admin-managed tool status or accessTier on update', () => {
    const seedPath = join(process.cwd(), 'prisma', 'seed.ts');
    const source = readFileSync(seedPath, 'utf8');
    const toolUpsertMatch = source.match(/prisma\.tool\.upsert\(\{([\s\S]*?)\}\);/);
    expect(toolUpsertMatch).not.toBeNull();
    const updateBlock = toolUpsertMatch![1]!.split('update:')[1] ?? '';
    expect(updateBlock).not.toMatch(/\bstatus\s*:/);
    expect(updateBlock).not.toMatch(/\baccessTier\s*:/);
  });
});
