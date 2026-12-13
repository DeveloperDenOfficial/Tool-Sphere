'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminHubTabs, SEO_HUB_TABS } from '../AdminHubTabs';
import { pushAdminToast } from '../AdminToastHost';

interface AuditIssue {
  severity: string;
  code: string;
  route: string;
  message: string;
}

interface AuditRunRow {
  id: string;
  auditType: string;
  status: string;
  liveTools: number;
  activeCategories: number;
  issueCount: number;
  issuesJson: AuditIssue[];
  createdAt: string;
}

export function SeoAuditsClient() {
  const [runs, setRuns] = useState<AuditRunRow[]>([]);
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    const data = await adminFetch<AuditRunRow[]>('/admin/seo/audit/runs');
    setRuns(data);
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load audit runs'),
    );
  }, [load]);

  const handleRun = async () => {
    setRunning(true);
    try {
      await adminFetch('/admin/seo/audit/run', { method: 'POST', body: JSON.stringify({}) });
      pushAdminToast('success', 'SEO audit completed');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Audit failed');
    } finally {
      setRunning(false);
    }
  };

  const latest = runs[0] ?? null;

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={SEO_HUB_TABS} ariaLabel="SEO & Search Growth sections" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--fg)]">Technical SEO Audits</h1>
          <p className="text-xs text-[var(--fg-muted)] mt-1">
            Inspect persisted audit runs across routes, tools, categories, redirects, and /llms.txt.
          </p>
        </div>
        <button
          type="button"
          disabled={running}
          onClick={() => void handleRun()}
          className="rounded-xl bg-[var(--primary)] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
        >
          {running ? 'Running Auditâ€¦' : 'Run SEO Audit'}
        </button>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-sm font-bold text-[var(--fg)]">
          Latest Findings {latest ? `(${latest.issueCount})` : ''}
        </h2>
        {!latest ? (
          <p className="text-xs text-[var(--fg-muted)] py-4">No audit runs recorded yet.</p>
        ) : latest.issuesJson.length === 0 ? (
          <p className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold py-2">
            Zero issues found in the latest audit!
          </p>
        ) : (
          <div className="space-y-2">
            {latest.issuesJson.map((issue, idx) => (
              <div
                key={`${issue.code}-${issue.route}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-[var(--fg)]">{issue.route}</span>
                  <span className="mx-2 text-[var(--fg-muted)]">â€”</span>
                  <span className="text-[var(--fg-muted)]">{issue.message}</span>
                </div>
                <span className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">
                  {issue.severity}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-sm font-bold text-[var(--fg)]">Audit Run History ({runs.length})</h2>
        <div className="space-y-2">
          {runs.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
            >
              <span className="text-[var(--fg)]">
                <strong>{r.issueCount} issues</strong> Â· {r.liveTools} live tools Â·{' '}
                {r.activeCategories} categories
              </span>
              <span className="text-[var(--fg-muted)]">
                {new Date(r.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
