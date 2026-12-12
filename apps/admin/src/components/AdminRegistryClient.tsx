'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar, usePagination } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';

interface ToolRow {
  readonly id: string;
  readonly canonicalId: string;
  readonly slug: string;
  readonly name: string;
  readonly executionMethod: string;
  readonly accessTier: 'FREE' | 'PRO';
  readonly status: 'DRAFT' | 'LIVE' | 'DISABLED';
  readonly version: string;
  readonly categories: ReadonlyArray<{ category: { slug: string; name: string } }>;
}

interface CategoryRow {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly sortOrder: number;
  readonly minToolsToShow: number;
  readonly isActive: boolean;
  readonly _count: { tools: number };
}

export function AdminRegistryClient() {
  const [tab, setTab] = useState<'tools' | 'categories'>('tools');
  const [tools, setTools] = useState<ToolRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const [tRes, cRes] = await Promise.all([
        adminFetch<{ tools: ToolRow[] }>('/admin/tools'),
        adminFetch<{ categories: CategoryRow[] }>('/admin/categories'),
      ]);
      setTools(tRes.tools);
      setCategories(cRes.categories);
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load registry.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateTool(id: string, patch: { status?: 'DRAFT' | 'LIVE' | 'DISABLED'; accessTier?: 'FREE' | 'PRO' }) {
    try {
      await adminFetch(`/admin/tools/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update tool.');
    }
  }

  async function updateCategory(id: string, patch: { isActive?: boolean; minToolsToShow?: number }) {
    try {
      await adminFetch(`/admin/categories/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update category.');
    }
  }

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with an admin account to manage tools and categories.
      </Notice>
    );
  }

  const filteredTools = tools.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return t.name.toLowerCase().includes(q) || t.canonicalId.toLowerCase().includes(q);
  });
  const toolPager = usePagination(filteredTools, ADMIN_MAX_PAGE_SIZE);
  const catPager = usePagination(categories, ADMIN_MAX_PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button size="sm" variant={tab === 'tools' ? 'primary' : 'secondary'} onClick={() => setTab('tools')}>
            Tools ({tools.length})
          </Button>
          <Button size="sm" variant={tab === 'categories' ? 'primary' : 'secondary'} onClick={() => setTab('categories')}>
            Categories ({categories.length})
          </Button>
        </div>
        {tab === 'tools' ? (
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tools..."
            className="rounded-md border border-hairline bg-surface px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]"
          />
        ) : null}
      </div>

      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      {loading ? (
        <div className="rounded-xl border border-hairline bg-surface p-8 text-center font-mono text-xs text-ink-muted">
          Loading registry from database...
        </div>
      ) : tab === 'tools' ? (
        <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-2.5">Tool</th>
                <th className="px-4 py-2.5">Execution</th>
                <th className="px-4 py-2.5">Tier</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody>
              {toolPager.pageItems.map((tool) => (
                <tr key={tool.id} className="border-b border-hairline last:border-none hover:bg-inset">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold">{tool.name}</div>
                    <div className="font-mono text-[11px] text-ink-muted">{tool.canonicalId}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge tone={tool.executionMethod === 'SERVER' ? 'signal' : 'teal'}>{tool.executionMethod}</Badge>
                  </td>
                  <td className="px-4 py-2.5">
                    <select
                      value={tool.accessTier}
                      onChange={(e) => void updateTool(tool.id, { accessTier: e.target.value as 'FREE' | 'PRO' })}
                      className="rounded border border-hairline bg-inset px-2 py-1 font-mono text-xs"
                    >
                      <option value="FREE">FREE</option>
                      <option value="PRO">PRO</option>
                    </select>
                  </td>
                  <td className="px-4 py-2.5">
                    <select
                      value={tool.status}
                      onChange={(e) => void updateTool(tool.id, { status: e.target.value as 'DRAFT' | 'LIVE' | 'DISABLED' })}
                      className="rounded border border-hairline bg-inset px-2 py-1 font-mono text-xs"
                    >
                      <option value="LIVE">LIVE</option>
                      <option value="DRAFT">DRAFT</option>
                      <option value="DISABLED">DISABLED</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <PaginationBar
            page={toolPager.page}
            pageSize={toolPager.pageSize}
            totalCount={toolPager.totalCount}
            loading={loading}
            onPageChange={toolPager.setPage}
          />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Tools</th>
                <th className="px-4 py-2.5">Min To Index</th>
                <th className="px-4 py-2.5">Active</th>
              </tr>
            </thead>
            <tbody>
              {catPager.pageItems.map((cat) => (
                <tr key={cat.id} className="border-b border-hairline last:border-none">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold">{cat.name}</div>
                    <div className="font-mono text-[11px] text-ink-muted">{cat.slug}</div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs">{cat._count.tools}</td>
                  <td className="px-4 py-2.5">
                    <input
                      type="number"
                      min={1}
                      max={50}
                      defaultValue={cat.minToolsToShow}
                      onBlur={(e) => void updateCategory(cat.id, { minToolsToShow: Number(e.target.value) })}
                      className="w-16 rounded border border-hairline bg-inset px-2 py-1 font-mono text-xs"
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <Button size="sm" onClick={() => void updateCategory(cat.id, { isActive: !cat.isActive })}>
                      {cat.isActive ? 'Disable' : 'Enable'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <PaginationBar
            page={catPager.page}
            pageSize={catPager.pageSize}
            totalCount={catPager.totalCount}
            loading={loading}
            onPageChange={catPager.setPage}
          />
        </div>
      )}
    </div>
  );
}
