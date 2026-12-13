'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminHubTabs, SEO_HUB_TABS } from '../AdminHubTabs';
import { pushAdminToast } from '../AdminToastHost';

interface CoverageData {
  cmsPages: Array<{ id: string; slug: string; title: string; status: string; route: string; hasSeoMeta: boolean }>;
  tools: Array<{ slug: string; name: string; hasDescription: boolean; hasOverride: boolean; isIndexable: boolean }>;
  categories: Array<{ slug: string; name: string; hasOverride: boolean; isIndexable: boolean }>;
}

export function SeoContentClient() {
  const [data, setData] = useState<CoverageData | null>(null);

  const load = useCallback(async () => {
    const res = await adminFetch<CoverageData>('/admin/seo/content-coverage');
    setData(res);
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load content coverage'),
    );
  }, [load]);

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={SEO_HUB_TABS} ariaLabel="SEO & Search Growth sections" />

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-sm font-bold text-[var(--fg)]">
          CMS Pages Coverage ({data?.cmsPages.length ?? 0})
        </h2>
        <div className="space-y-2">
          {(data?.cmsPages ?? []).length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)] py-3">No CMS pages published yet.</p>
          ) : (
            data?.cmsPages.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
              >
                <span className="text-[var(--fg)] font-semibold">
                  {p.title} <span className="font-mono text-[var(--fg-muted)]">({p.route})</span>
                </span>
                <span className={p.hasSeoMeta ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-amber-700 dark:text-amber-400 font-semibold'}>
                  {p.hasSeoMeta ? 'Meta Configured' : 'Missing Route Meta'}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-sm font-bold text-[var(--fg)]">
          Live Tools SEO Gaps ({(data?.tools ?? []).filter((t) => !t.hasDescription).length} short descriptions)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {(data?.tools ?? []).map((t) => (
            <div
              key={t.slug}
              className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
            >
              <span className="text-[var(--fg)] truncate pr-2">{t.name}</span>
              <span className={t.hasDescription ? 'text-emerald-700 dark:text-emerald-400 shrink-0' : 'text-amber-700 dark:text-amber-400 shrink-0 font-semibold'}>
                {t.hasDescription ? 'OK' : 'Short Desc'}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
