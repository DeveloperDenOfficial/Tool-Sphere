'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar, usePagination } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface ToolRow {
  readonly id: string;
  readonly canonicalId: string;
  readonly slug: string;
  readonly name: string;
  readonly shortDescription?: string;
  readonly executionMethod: string;
  readonly accessTier: 'FREE' | 'PRO';
  readonly status: 'DRAFT' | 'LIVE' | 'DISABLED';
  readonly version: string;
  readonly tags?: readonly string[];
  readonly synonyms?: readonly string[];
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
  const [totalTools, setTotalTools] = useState(0);
  const [toolPage, setToolPage] = useState(1);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LIVE' | 'DRAFT' | 'DISABLED'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [creatingCat, setCreatingCat] = useState(false);
  const [newCatSlug, setNewCatSlug] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [editing, setEditing] = useState<{
    id: string;
    canonicalId: string;
    name: string;
    shortDescription: string;
    accessTier: 'FREE' | 'PRO';
    status: 'DRAFT' | 'LIVE' | 'DISABLED';
    tagsCsv: string;
    synonymsCsv: string;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const qs = new URLSearchParams({
        page: String(toolPage),
        pageSize: String(ADMIN_MAX_PAGE_SIZE),
        ...(search.trim() ? { q: search.trim() } : {}),
        ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
        ...(categoryFilter ? { category: categoryFilter } : {}),
      });
      const [tRes, cRes] = await Promise.all([
        adminFetch<{ tools: ToolRow[]; total?: number }>(`/admin/tools?${qs.toString()}`),
        adminFetch<{ categories: CategoryRow[] }>('/admin/categories'),
      ]);
      setTools(tRes.tools);
      setTotalTools(tRes.total ?? tRes.tools.length);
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
  }, [toolPage, search, statusFilter, categoryFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!editing) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !savingEdit) setEditing(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [editing, savingEdit]);

  async function updateTool(
    id: string,
    patch: {
      name?: string;
      shortDescription?: string;
      status?: 'DRAFT' | 'LIVE' | 'DISABLED';
      accessTier?: 'FREE' | 'PRO';
      tags?: string[];
      synonyms?: string[];
    },
  ): Promise<boolean> {
    try {
      await adminFetch(`/admin/tools/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      pushAdminToast('success', 'Tool updated.');
      await load();
      return true;
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update tool.');
      return false;
    }
  }

  async function saveDrawer(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const splitCsv = (raw: string) =>
        raw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      const ok = await updateTool(editing.id, {
        name: editing.name,
        ...(editing.shortDescription.trim().length >= 5
          ? { shortDescription: editing.shortDescription.trim() }
          : {}),
        accessTier: editing.accessTier,
        status: editing.status,
        tags: splitCsv(editing.tagsCsv),
        synonyms: splitCsv(editing.synonymsCsv),
      });
      if (ok) {
        setEditing(null);
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    setSavingEdit(true);
    try {
      await adminFetch('/admin/categories', {
        method: 'POST',
        body: JSON.stringify({
          slug: newCatSlug.trim().toLowerCase(),
          name: newCatName.trim(),
          description: newCatDesc.trim(),
        }),
      });
      pushAdminToast('success', 'Category created.');
      setNewCatSlug('');
      setNewCatName('');
      setNewCatDesc('');
      setCreatingCat(false);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to create category.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function updateCategory(id: string, patch: { isActive?: boolean; minToolsToShow?: number }) {
    try {
      await adminFetch(`/admin/categories/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      pushAdminToast('success', 'Category updated.');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update category.');
    }
  }

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with an admin account to manage tools and categories.
      </Notice>
    );
  }

  const catPager = usePagination(categories, ADMIN_MAX_PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={tab === 'tools' ? 'primary' : 'secondary'} onClick={() => setTab('tools')}>
            Tools ({totalTools})
          </Button>
          <Button size="sm" variant={tab === 'categories' ? 'primary' : 'secondary'} onClick={() => setTab('categories')}>
            Categories ({categories.length})
          </Button>
        </div>

        {tab === 'tools' ? (
          <div className="flex flex-wrap items-center gap-2">
            {(['ALL', 'LIVE', 'DRAFT', 'DISABLED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setToolPage(1);
                  setStatusFilter(st);
                }}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  statusFilter === st
                    ? 'bg-[#2563EB] text-white'
                    : 'border border-hairline bg-surface text-ink-muted hover:text-ink-primary'
                }`}
              >
                {st}
              </button>
            ))}
            <select
              value={categoryFilter}
              onChange={(e) => {
                setToolPage(1);
                setCategoryFilter(e.target.value);
              }}
              aria-label="Filter by category"
              className="rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-[#2563EB]"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
            </select>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setToolPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Filter tools..."
              className="rounded-md border border-hairline bg-surface px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]"
            />
          </div>
        ) : (
          <Button size="sm" variant="primary" onClick={() => setCreatingCat((v) => !v)}>
            {creatingCat ? 'Close Form' : '+ New Category'}
          </Button>
        )}
      </div>

      {tab === 'categories' && creatingCat ? (
        <form onSubmit={handleCreateCategory} className="grid grid-cols-1 gap-3 rounded-xl border border-hairline bg-surface p-4 sm:grid-cols-3">
          <input
            type="text"
            required
            pattern="[a-z0-9-]+"
            placeholder="slug (e.g. audio-tools)"
            value={newCatSlug}
            onChange={(e) => setNewCatSlug(e.target.value)}
            className="rounded-md border border-hairline bg-inset px-3 py-1.5 font-mono text-xs outline-none focus:border-[#2563EB]"
          />
          <input
            type="text"
            required
            placeholder="Category Name"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            className="rounded-md border border-hairline bg-inset px-3 py-1.5 text-xs outline-none focus:border-[#2563EB]"
          />
          <div className="flex gap-2">
            <input
              type="text"
              required
              placeholder="Short description"
              value={newCatDesc}
              onChange={(e) => setNewCatDesc(e.target.value)}
              className="min-w-0 flex-1 rounded-md border border-hairline bg-inset px-3 py-1.5 text-xs outline-none focus:border-[#2563EB]"
            />
            <Button size="sm" variant="primary" type="submit" disabled={savingEdit}>
              Create
            </Button>
          </div>
        </form>
      ) : null}

      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      {loading ? (
        <div className="h-64 animate-pulse rounded-xl border border-hairline bg-surface" />
      ) : tab === 'tools' ? (
        <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-2.5">Tool</th>
                <th className="px-4 py-2.5">Execution</th>
                <th className="px-4 py-2.5">Tier</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Edit</th>
              </tr>
            </thead>
            <tbody>
              {tools.map((tool) => (
                <tr key={tool.id} className="border-b border-hairline last:border-none hover:bg-inset">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold">{tool.name}</div>
                    <div className="font-mono text-[11px] text-ink-muted">{tool.canonicalId}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge tone={tool.executionMethod === 'SERVER' ? 'signal' : 'teal'}>{tool.executionMethod}</Badge>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs">{tool.accessTier}</td>
                  <td className="px-4 py-2.5">
                    <Badge tone={tool.status === 'LIVE' ? 'teal' : tool.status === 'DRAFT' ? 'neutral' : 'signal'}>
                      {tool.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setEditing({
                          id: tool.id,
                          canonicalId: tool.canonicalId,
                          name: tool.name,
                          shortDescription: tool.shortDescription ?? '',
                          accessTier: tool.accessTier,
                          status: tool.status,
                          tagsCsv: (tool.tags ?? []).join(', '),
                          synonymsCsv: (tool.synonyms ?? []).join(', '),
                        })
                      }
                    >
                      Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <PaginationBar
            page={toolPage}
            pageSize={ADMIN_MAX_PAGE_SIZE}
            totalCount={totalTools}
            loading={loading}
            onPageChange={setToolPage}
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

      {/* Slide-Over Tool Editor Drawer */}
      {editing ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit tool"
          className="fixed inset-0 z-[110] flex justify-end bg-black/50 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingEdit) setEditing(null);
          }}
        >
          <form onSubmit={saveDrawer} className="flex h-full w-full max-w-md flex-col border-l border-hairline bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-hairline pb-4">
              <div>
                <div className="font-mono text-[11px] text-ink-muted">{editing.canonicalId}</div>
                <h2 className="mt-1 font-display text-lg font-bold text-ink-primary">Edit Tool</h2>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-ink-muted hover:bg-inset"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto py-5">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink-muted">Tool Name</span>
                <input
                  type="text"
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink-muted">Short Description</span>
                <textarea
                  rows={3}
                  value={editing.shortDescription}
                  onChange={(e) => setEditing({ ...editing, shortDescription: e.target.value })}
                  className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-ink-muted">Access Tier</span>
                  <select
                    value={editing.accessTier}
                    onChange={(e) => setEditing({ ...editing, accessTier: e.target.value as 'FREE' | 'PRO' })}
                    className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm"
                  >
                    <option value="FREE">FREE</option>
                    <option value="PRO">PRO</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-ink-muted">Status</span>
                  <select
                    value={editing.status}
                    onChange={(e) => setEditing({ ...editing, status: e.target.value as 'DRAFT' | 'LIVE' | 'DISABLED' })}
                    className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm"
                  >
                    <option value="LIVE">LIVE</option>
                    <option value="DRAFT">DRAFT</option>
                    <option value="DISABLED">DISABLED</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink-muted">Search Tags (comma-separated)</span>
                <input
                  type="text"
                  value={editing.tagsCsv}
                  onChange={(e) => setEditing({ ...editing, tagsCsv: e.target.value })}
                  placeholder="pdf, compress, optimize"
                  className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs outline-none focus:border-[#2563EB]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-ink-muted">Synonyms (comma-separated)</span>
                <input
                  type="text"
                  value={editing.synonymsCsv}
                  onChange={(e) => setEditing({ ...editing, synonymsCsv: e.target.value })}
                  placeholder="shrink pdf, reduce size"
                  className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs outline-none focus:border-[#2563EB]"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-hairline pt-4">
              <Button size="sm" variant="secondary" type="button" onClick={() => setEditing(null)} disabled={savingEdit}>
                Cancel
              </Button>
              <Button size="sm" variant="primary" type="submit" disabled={savingEdit}>
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
