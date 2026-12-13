'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminHubTabs, SEO_HUB_TABS } from '../AdminHubTabs';

interface SeoOverviewData {
  counts: {
    publishedCmsPages: number;
    routeConfigs: number;
    activeRedirects: number;
    trackedKeywords: number;
    entityOverrides: number;
  };
  performance30d: {
    gscClicks: number;
    gscImpressions: number;
    avgCtr: number;
    ga4Sessions: number;
    ga4Users: number;
  };
  latestAudit: {
    id: string;
    issueCount: number;
    createdAt: string;
  } | null;
  recentRevisions: Array<{
    id: string;
    revisionType: string;
    note: string | null;
    createdAt: string;
  }>;
}

export function SeoOverviewClient() {
  const [data, setData] = useState<SeoOverviewData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const res = await adminFetch<SeoOverviewData>('/admin/seo/overview');
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load SEO overview.');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = data?.counts ?? {
    publishedCmsPages: 0,
    routeConfigs: 0,
    activeRedirects: 0,
    trackedKeywords: 0,
    entityOverrides: 0,
  };
  const perf = data?.performance30d ?? {
    gscClicks: 0,
    gscImpressions: 0,
    avgCtr: 0,
    ga4Sessions: 0,
    ga4Users: 0,
  };

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={SEO_HUB_TABS} ariaLabel="SEO & Search Growth sections" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--fg)]">SEO &amp; AI Search Overview</h1>
          <p className="text-xs text-[var(--fg-muted)] mt-1">
            Central command for metadata, indexing, redirects, verified search analytics, and technical audits.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--fg)] hover:bg-[var(--bg-subtle)]"
        >
          Refresh
        </button>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-400">
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Published CMS Pages', value: counts.publishedCmsPages },
          { label: 'SEO Route Configs', value: counts.routeConfigs },
          { label: 'Active Redirects', value: counts.activeRedirects },
          { label: 'Tracked Keywords', value: counts.trackedKeywords },
          { label: 'Entity Overrides', value: counts.entityOverrides },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4"
          >
            <div className="text-[11px] font-medium text-[var(--fg-muted)]">{card.label}</div>
            <div className="mt-2 text-2xl font-bold text-[var(--fg)]">{card.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--fg)]">
              Verified First-Party Search Performance (30d)
            </h2>
            <Link
              href="/seo/integrations"
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              Manage â†’
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
              <div className="text-[11px] text-[var(--fg-muted)]">GSC Clicks</div>
              <div className="mt-1 text-lg font-bold text-[var(--fg)]">{perf.gscClicks}</div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
              <div className="text-[11px] text-[var(--fg-muted)]">Impressions</div>
              <div className="mt-1 text-lg font-bold text-[var(--fg)]">{perf.gscImpressions}</div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
              <div className="text-[11px] text-[var(--fg-muted)]">Avg CTR</div>
              <div className="mt-1 text-lg font-bold text-[var(--fg)]">{perf.avgCtr}%</div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
              <div className="text-[11px] text-[var(--fg-muted)]">GA4 Sessions (30d)</div>
              <div className="mt-1 text-lg font-bold text-[var(--fg)]">{perf.ga4Sessions}</div>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
              <div className="text-[11px] text-[var(--fg-muted)]">GA4 Users (30d)</div>
              <div className="mt-1 text-lg font-bold text-[var(--fg)]">{perf.ga4Users}</div>
            </div>
          </div>
          {perf.gscImpressions === 0 && perf.ga4Sessions === 0 ? (
            <p className="text-[11px] text-[var(--fg-muted)]">
              No metric snapshots ingested yet. Connect GSC or GA4 in Integrations to sync real data.
            </p>
          ) : null}
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--fg)]">Recent SEO Revisions &amp; Audit Activity</h2>
            <Link
              href="/seo/audits"
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              Run Audit â†’
            </Link>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs text-[var(--fg)]">
            {data?.latestAudit ? (
              <>
                Latest Audit: <strong>{data.latestAudit.issueCount} issues</strong> (
                {new Date(data.latestAudit.createdAt).toLocaleString()})
              </>
            ) : (
              'No SEO audits run yet.'
            )}
          </div>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {(data?.recentRevisions ?? []).length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)] py-4 text-center">
                No SEO revisions recorded yet.
              </p>
            ) : (
              data?.recentRevisions.map((rev) => (
                <div
                  key={rev.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-[11px]"
                >
                  <span className="font-mono text-[var(--fg)] truncate pr-2">
                    {rev.note || rev.revisionType}
                  </span>
                  <span className="text-[var(--fg-muted)] shrink-0">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
