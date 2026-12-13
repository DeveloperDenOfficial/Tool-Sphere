'use client';

import { ADMIN_MAX_PAGE_SIZE, PaginationBar } from '@toolsphere/ui';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminHubTabs, SEO_HUB_TABS } from '../AdminHubTabs';
import { pushAdminToast } from '../AdminToastHost';

interface KeywordRow {
  id: string;
  keyword: string;
  targetRoute: string;
  groupName: string | null;
  isPrimary: boolean;
  searchVolume: number | null;
  currentPosition: number | null;
  providerSource: string | null;
}

export function SeoKeywordsClient() {
  const [rows, setRows] = useState<KeywordRow[]>([]);
  const [page, setPage] = useState(1);
  const [keyword, setKeyword] = useState('');
  const [targetRoute, setTargetRoute] = useState('/');
  const [groupName, setGroupName] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [researchQuery, setResearchQuery] = useState('');

  const load = useCallback(async () => {
    const data = await adminFetch<KeywordRow[]>('/admin/seo/keywords');
    setRows(data);
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load keywords'),
    );
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/admin/seo/keywords', {
        method: 'POST',
        body: JSON.stringify({
          keyword,
          targetRoute,
          groupName: groupName.trim() || null,
          isPrimary: true,
        }),
      });
      setKeyword('');
      pushAdminToast('success', 'Keyword added to tracker');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to add keyword');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await adminFetch(`/admin/seo/keywords/${id}`, { method: 'DELETE' });
      pushAdminToast('success', 'Keyword removed');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleSaveDataForSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/admin/seo/advanced/connect', {
        method: 'POST',
        body: JSON.stringify({ provider: 'DATAFORSEO', credentialSecret: apiKey }),
      });
      setApiKey('');
      pushAdminToast('success', 'DataForSEO key saved');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save key');
    }
  };

  const handleResearch = async (saveToTracker: boolean) => {
    const keywords = researchQuery
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (keywords.length === 0) return;
    try {
      const res = await adminFetch<{ message: string }>('/admin/seo/advanced/dataforseo/research', {
        method: 'POST',
        body: JSON.stringify({ keywords, saveToTracker, targetRoute }),
      });
      pushAdminToast('info', res.message);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Lookup failed');
    }
  };

  const slice = rows.slice((page - 1) * ADMIN_MAX_PAGE_SIZE, page * ADMIN_MAX_PAGE_SIZE);

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={SEO_HUB_TABS} ariaLabel="SEO & Search Growth sections" />

      <form
        onSubmit={(e) => void handleAdd(e)}
        className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
      >
        <label className="space-y-1 text-xs">
          <span className="font-semibold text-[var(--fg-muted)]">Keyword</span>
          <input
            required
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="compress pdf free"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="font-semibold text-[var(--fg-muted)]">Target Route</span>
          <input
            value={targetRoute}
            onChange={(e) => setTargetRoute(e.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="font-semibold text-[var(--fg-muted)]">Group</span>
          <input
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="PDF Tools"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
        </label>
        <button
          type="submit"
          className="h-9 rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-white"
        >
          + Add Keyword
        </button>
      </form>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-sm font-bold text-[var(--fg)]">
          Optional DataForSEO Research (Third-Party Estimates)
        </h2>
        <form onSubmit={(e) => void handleSaveDataForSeo(e)} className="flex flex-wrap gap-2">
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="DataForSEO API credential"
            className="flex-1 min-w-[220px] rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <button
            type="submit"
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--fg)]"
          >
            Save DataForSEO Key
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          <input
            value={researchQuery}
            onChange={(e) => setResearchQuery(e.target.value)}
            placeholder="keyword one, keyword two"
            className="flex-1 min-w-[220px] rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <button
            type="button"
            onClick={() => void handleResearch(false)}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--fg)]"
          >
            Lookup Estimates
          </button>
          <button
            type="button"
            onClick={() => void handleResearch(true)}
            className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white"
          >
            Lookup &amp; Save to Tracker
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3 overflow-x-auto">
        <h2 className="text-sm font-bold text-[var(--fg)]">Tracked Keywords ({rows.length})</h2>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--border)] text-left text-[var(--fg-muted)]">
              <th className="py-2 pr-3">Keyword</th>
              <th className="py-2 pr-3">Target Route</th>
              <th className="py-2 pr-3">Group</th>
              <th className="py-2 pr-3">Volume</th>
              <th className="py-2 pr-3">Position</th>
              <th className="py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {slice.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-[var(--fg-muted)]">
                  No tracked keywords yet.
                </td>
              </tr>
            ) : (
              slice.map((k) => (
                <tr key={k.id} className="border-b border-[var(--border)]/60">
                  <td className="py-2.5 pr-3 font-semibold text-[var(--fg)]">{k.keyword}</td>
                  <td className="py-2.5 pr-3 font-mono text-[var(--fg-muted)]">{k.targetRoute}</td>
                  <td className="py-2.5 pr-3 text-[var(--fg-muted)]">{k.groupName || 'â€”'}</td>
                  <td className="py-2.5 pr-3 text-[var(--fg)]">{k.searchVolume ?? 'â€”'}</td>
                  <td className="py-2.5 pr-3 text-[var(--fg)]">{k.currentPosition ?? 'â€”'}</td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => void handleDelete(k.id)}
                      className="text-rose-700 dark:text-rose-400 font-semibold hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <PaginationBar
          page={page}
          pageSize={ADMIN_MAX_PAGE_SIZE}
          totalCount={rows.length}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}
