'use client';

import { ADMIN_MAX_PAGE_SIZE, PaginationBar } from '@toolsphere/ui';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminConfirmModal } from '../AdminConfirmModal';
import { AdminHubTabs, SEO_HUB_TABS } from '../AdminHubTabs';
import { pushAdminToast } from '../AdminToastHost';

interface SeoRouteRow {
  id: string;
  routePattern: string;
  title: string | null;
  description: string | null;
  canonicalUrl: string | null;
  robotsDirective: string;
  targetKeyword: string | null;
  seoStatus: string;
  isIndexable: boolean;
  updatedAt: string;
}

export function SeoPagesClient() {
  const [rows, setRows] = useState<SeoRouteRow[]>([]);
  const [page, setPage] = useState(1);
  const [routePattern, setRoutePattern] = useState('/');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [canonicalUrl, setCanonicalUrl] = useState('');
  const [robotsDirective, setRobotsDirective] = useState('index, follow');
  const [targetKeyword, setTargetKeyword] = useState('');
  const [isIndexable, setIsIndexable] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SeoRouteRow | null>(null);

  const load = useCallback(async () => {
    const data = await adminFetch<SeoRouteRow[]>('/admin/seo/routes');
    setRows(data);
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load route metadata'),
    );
  }, [load]);

  const selectRow = (r: SeoRouteRow) => {
    setRoutePattern(r.routePattern);
    setTitle(r.title ?? '');
    setDescription(r.description ?? '');
    setCanonicalUrl(r.canonicalUrl ?? '');
    setRobotsDirective(r.robotsDirective);
    setTargetKeyword(r.targetKeyword ?? '');
    setIsIndexable(r.isIndexable);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminFetch('/admin/seo/routes', {
        method: 'POST',
        body: JSON.stringify({
          routePattern,
          title: title.trim() || null,
          description: description.trim() || null,
          canonicalUrl: canonicalUrl.trim() || null,
          robotsDirective,
          targetKeyword: targetKeyword.trim() || null,
          isIndexable,
          seoStatus: 'PUBLISHED',
        }),
      });
      pushAdminToast('success', `Saved SEO metadata for ${routePattern}`);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/admin/seo/routes/${deleteTarget.id}`, { method: 'DELETE' });
      pushAdminToast('success', `Deleted ${deleteTarget.routePattern}`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const pageSlice = rows.slice((page - 1) * ADMIN_MAX_PAGE_SIZE, page * ADMIN_MAX_PAGE_SIZE);

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={SEO_HUB_TABS} ariaLabel="SEO & Search Growth sections" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--fg)]">Configured Routes ({rows.length})</h2>
            <button
              type="button"
              onClick={() => {
                setRoutePattern('/');
                setTitle('');
                setDescription('');
                setCanonicalUrl('');
                setRobotsDirective('index, follow');
                setTargetKeyword('');
                setIsIndexable(true);
              }}
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              + New Route
            </button>
          </div>
          <div className="space-y-2">
            {pageSlice.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)] py-6 text-center">
                No route configs saved yet.
              </p>
            ) : (
              pageSlice.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => selectRow(r)}
                    className="text-left min-w-0 flex-1"
                  >
                    <div className="font-mono text-xs font-semibold text-[var(--fg)] truncate">
                      {r.routePattern}
                    </div>
                    <div className="text-[11px] text-[var(--fg-muted)] truncate">
                      {r.title || 'No custom title'} Â· {r.isIndexable ? 'index' : 'noindex'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(r)}
                    className="ml-2 text-[11px] font-semibold text-rose-700 dark:text-rose-400 hover:underline shrink-0"
                  >
                    Delete
                  </button>
                </div>
              ))
            )}
          </div>
          <PaginationBar
            page={page}
            pageSize={ADMIN_MAX_PAGE_SIZE}
            totalCount={rows.length}
            onPageChange={setPage}
          />
        </section>

        <form
          onSubmit={(e) => void handleSave(e)}
          className="lg:col-span-7 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-[var(--fg)]">Route Meta Editor</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Route Pattern</span>
              <input
                required
                value={routePattern}
                onChange={(e) => setRoutePattern(e.target.value)}
                placeholder="/tools/merge-pdf"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Target Keyword</span>
              <input
                value={targetKeyword}
                onChange={(e) => setTargetKeyword(e.target.value)}
                placeholder="merge pdf online free"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
          </div>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">
              Meta Title ({title.length}/160)
            </span>
            <input
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">
              Meta Description ({description.length}/320)
            </span>
            <textarea
              rows={3}
              maxLength={320}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Canonical URL</span>
              <input
                value={canonicalUrl}
                onChange={(e) => setCanonicalUrl(e.target.value)}
                placeholder="https://toolsphere.app/tools/merge-pdf"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Robots Directive</span>
              <select
                value={robotsDirective}
                onChange={(e) => setRobotsDirective(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
              >
                <option value="index, follow">index, follow</option>
                <option value="noindex, follow">noindex, follow</option>
                <option value="noindex, nofollow">noindex, nofollow</option>
              </select>
            </label>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--fg)]">
            <input
              type="checkbox"
              checked={isIndexable}
              onChange={(e) => setIsIndexable(e.target.checked)}
            />
            Allow indexing in sitemap &amp; search engines
          </label>
          <div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[var(--primary)] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'Savingâ€¦' : 'Save Route Meta'}
            </button>
          </div>
        </form>
      </div>

      <AdminConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete SEO Route Config"
        description={`Remove custom SEO metadata for "${deleteTarget?.routePattern ?? ''}"?`}
        confirmLabel="Delete"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
