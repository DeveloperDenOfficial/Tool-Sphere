'use client';

import { Badge, Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';

interface OverviewStats {
  readonly users: number;
  readonly admins: number;
  readonly tools: number;
  readonly liveTools: number;
  readonly categories: number;
  readonly indexableCategories: number;
  readonly executions: number;
  readonly openTickets: number;
  readonly cmsPages: number;
  readonly activeRedirects: number;
  readonly activeSubscriptions: number;
  readonly days?: number;
  readonly series?: ReadonlyArray<{ readonly date: string; readonly executions: number; readonly users: number }>;
  readonly storage: {
    readonly configured: boolean;
    readonly bucket: string | null;
    readonly fileCount: number;
    readonly totalBytes: number;
  };
  readonly security: {
    readonly mfaBypass: boolean;
    readonly turnstileConfigured: boolean;
  };
}

interface AuditLogRow {
  readonly id: string;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string | null;
  readonly ipAddress: string | null;
  readonly createdAt: string;
}

const QUICK_ACTIONS = [
  { href: '/registry', label: 'Tool Registry', desc: 'Publish or toggle tools' },
  { href: '/users', label: 'Users & Roles', desc: 'RBAC & account status' },
  { href: '/cms', label: 'CMS & Redirects', desc: 'Pages & 301/302 rules' },
  { href: '/plans', label: 'Plans & Billing', desc: 'Pricing & limits' },
  { href: '/support', label: 'Support Queue', desc: 'Open tickets' },
] as const;

export function AdminOverviewClient() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [days, setDays] = useState<7 | 14 | 30>(7);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async (rangeDays: 7 | 14 | 30 = days) => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const [overviewData, auditData] = await Promise.all([
        adminFetch<OverviewStats>(`/admin/overview?days=${rangeDays}`),
        adminFetch<{ logs?: AuditLogRow[] }>('/audit/logs?limit=8').catch(() => ({ logs: [] })),
      ]);
      setStats(overviewData);
      setLogs(auditData.logs ?? []);
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load overview.');
      }
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    void load(days);
  }, [load, days]);

  if (unauth) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-hairline bg-surface p-8 text-center shadow-xs">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl bg-[#2563EB]/10 font-mono text-sm font-bold text-[#2563EB]">
          TS
        </div>
        <h2 className="font-display text-xl font-bold text-ink-primary">Admin Sign-In Required</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Authenticate with your administrator account to view live platform telemetry, manage tools, and inspect security logs.
        </p>
        <div className="mt-5">
          <Link href="/login">
            <Button size="md" variant="primary">
              Go to Admin Sign In â†’
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl border border-hairline bg-surface p-5" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-72 animate-pulse rounded-2xl border border-hairline bg-surface lg:col-span-7" />
          <div className="h-72 animate-pulse rounded-2xl border border-hairline bg-surface lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <Notice
        tone="error"
        title="Failed to load overview"
        action={
          <Button size="sm" onClick={() => void load()}>
            Retry
          </Button>
        }
      >
        {error ?? 'Unknown error.'}
      </Notice>
    );
  }

  const livePct = stats.tools > 0 ? Math.round((stats.liveTools / stats.tools) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={stats.security.mfaBypass ? 'signal' : 'teal'}>
            {stats.security.mfaBypass ? 'MFA Bypassed (Dev Flag)' : 'TOTP MFA Enforced'}
          </Badge>
          <Badge tone={stats.storage.configured ? 'teal' : 'neutral'}>
            {stats.storage.configured ? `R2: ${stats.storage.bucket}` : 'R2 Not Configured'}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {([7, 14, 30] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-mono text-xs font-semibold ${
                days === d ? 'bg-[#2563EB] text-white' : 'border border-hairline bg-surface text-ink-muted hover:text-ink-primary'
              }`}
            >
              {d}d
            </button>
          ))}
          <Button size="sm" variant="secondary" onClick={() => void load(days)}>
            Refresh Telemetry
          </Button>
        </div>
      </div>

      {stats.series && stats.series.length > 0 ? (
        <div className="rounded-2xl border border-hairline bg-surface p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-ink-primary">
              Historical Activity (Last {days} Days â€” Live PostgreSQL)
            </h2>
            <span className="font-mono text-[11px] text-ink-muted">Executions (blue) Â· New Users (teal)</span>
          </div>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${stats.series.length}, minmax(0, 1fr))` }}>
            {(() => {
              const maxVal = Math.max(1, ...stats.series!.map((p) => Math.max(p.executions, p.users)));
              return stats.series!.map((pt) => (
                <div key={pt.date} className="flex flex-col items-center gap-1" title={`${pt.date}: ${pt.executions} execs, ${pt.users} users`}>
                  <div className="flex h-24 w-full items-end justify-center gap-0.5 rounded bg-inset/60 p-1">
                    <div
                      className="w-1/2 rounded-t bg-[#2563EB]"
                      style={{ height: `${Math.max(4, Math.round((pt.executions / maxVal) * 100))}%` }}
                    />
                    <div
                      className="w-1/2 rounded-t bg-teal-500"
                      style={{ height: `${Math.max(4, Math.round((pt.users / maxVal) * 100))}%` }}
                    />
                  </div>
                  <span className="hidden font-mono text-[9px] text-ink-muted sm:block">{pt.date.slice(5)}</span>
                </div>
              ));
            })()}
          </div>
        </div>
      ) : null}

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-hairline bg-surface p-5 transition-colors hover:border-[#2563EB]/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Total Users</span>
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#2563EB]/10 text-[#2563EB]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
              </svg>
            </span>
          </div>
          <div className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink-primary">
            {stats.users.toLocaleString()}
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-ink-muted">
            <span>{stats.admins} admin account(s)</span>
            <Link href="/users" className="font-semibold text-[#2563EB] hover:underline">
              Manage â†’
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-hairline bg-surface p-5 transition-colors hover:border-[#2563EB]/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Live Tools</span>
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2 2 7l10 5 10-5-10-5Z" />
                <path d="m2 17 10 5 10-5" />
                <path d="m2 12 10 5 10-5" />
              </svg>
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-extrabold tracking-tight text-ink-primary">
              {stats.liveTools}
            </span>
            <span className="font-mono text-sm text-ink-muted">/ {stats.tools}</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-inset">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${livePct}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-ink-muted">
            <span>{stats.indexableCategories}/{stats.categories} indexable</span>
            <Link href="/registry" className="font-semibold text-[#2563EB] hover:underline">
              Registry â†’
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-hairline bg-surface p-5 transition-colors hover:border-[#2563EB]/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Tool Executions</span>
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            </span>
          </div>
          <div className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink-primary">
            {stats.executions.toLocaleString()}
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-ink-muted">
            <span>{stats.activeSubscriptions} active subscription(s)</span>
            <Link href="/plans" className="font-semibold text-[#2563EB] hover:underline">
              Plans â†’
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-hairline bg-surface p-5 transition-colors hover:border-[#2563EB]/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Open Tickets</span>
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </span>
          </div>
          <div className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink-primary">
            {stats.openTickets}
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-ink-muted">
            <span>{stats.openTickets === 0 ? 'Queue clear' : 'Needs response'}</span>
            <Link href="/support" className="font-semibold text-[#2563EB] hover:underline">
              Queue â†’
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Actions Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {QUICK_ACTIONS.map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className="group rounded-xl border border-hairline bg-surface px-4 py-3 transition-all hover:-translate-y-0.5 hover:border-[#2563EB]/50 hover:shadow-xs"
          >
            <div className="flex items-center justify-between text-sm font-semibold text-ink-primary group-hover:text-[#2563EB]">
              <span>{a.label}</span>
              <span aria-hidden="true" className="text-xs opacity-60 group-hover:opacity-100">â†’</span>
            </div>
            <div className="mt-0.5 text-xs text-ink-muted">{a.desc}</div>
          </Link>
        ))}
      </div>

      {/* Operational Split: Recent Audit Feed + System Health */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Recent Audit Activity */}
        <section className="rounded-2xl border border-hairline bg-surface lg:col-span-7">
          <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-ink-primary">Recent Audit Activity</h2>
              <p className="text-xs text-ink-muted">Latest immutable admin &amp; security events</p>
            </div>
            <Link href="/audit" className="text-xs font-semibold text-[#2563EB] hover:underline">
              View all â†’
            </Link>
          </div>

          {logs.length === 0 ? (
            <div className="p-8 text-center text-sm text-ink-muted">
              No recent audit events recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-hairline">
              {logs.map((row) => (
                <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-semibold text-ink-primary">{row.action}</span>
                    <div className="text-xs text-ink-muted">
                      {row.entityType}
                      {row.entityId ? ` Â· ${row.entityId.slice(0, 8)}` : ''}
                      {row.ipAddress ? ` Â· ${row.ipAddress}` : ''}
                    </div>
                  </div>
                  <span className="whitespace-nowrap font-mono text-[11px] text-ink-muted">
                    {new Date(row.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* System Health & Security Posture */}
        <section className="rounded-2xl border border-hairline bg-surface lg:col-span-5">
          <div className="border-b border-hairline px-5 py-4">
            <h2 className="font-display text-base font-bold text-ink-primary">System Health &amp; Posture</h2>
            <p className="text-xs text-ink-muted">Live infrastructure &amp; configuration status</p>
          </div>

          <div className="divide-y divide-hairline text-sm">
            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <div className="font-medium text-ink-primary">Admin MFA</div>
                <div className="text-xs text-ink-muted">TOTP protection for privileged routes</div>
              </div>
              <Badge tone={stats.security.mfaBypass ? 'signal' : 'teal'}>
                {stats.security.mfaBypass ? 'Bypassed' : 'Enforced'}
              </Badge>
            </div>

            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <div className="font-medium text-ink-primary">Bot Protection</div>
                <div className="text-xs text-ink-muted">Cloudflare Turnstile verification</div>
              </div>
              <Badge tone={stats.security.turnstileConfigured ? 'teal' : 'neutral'}>
                {stats.security.turnstileConfigured ? 'Active' : 'Not Set'}
              </Badge>
            </div>

            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <div className="font-medium text-ink-primary">Object Storage (R2)</div>
                <div className="text-xs text-ink-muted">
                  {stats.storage.fileCount} file(s) Â· {(stats.storage.totalBytes / (1024 * 1024)).toFixed(2)} MB
                </div>
              </div>
              <Badge tone={stats.storage.configured ? 'teal' : 'neutral'}>
                {stats.storage.configured ? 'Connected' : 'Missing Env'}
              </Badge>
            </div>

            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <div className="font-medium text-ink-primary">CMS &amp; SEO Redirects</div>
                <div className="text-xs text-ink-muted">
                  {stats.cmsPages} page(s) Â· {stats.activeRedirects} active rule(s)
                </div>
              </div>
              <Link href="/cms" className="text-xs font-semibold text-[#2563EB] hover:underline">
                Manage â†’
              </Link>
            </div>

            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <div className="font-medium text-ink-primary">Billing (Paddle MoR)</div>
                <div className="text-xs text-ink-muted">{stats.activeSubscriptions} active subscription(s)</div>
              </div>
              <Link href="/plans" className="text-xs font-semibold text-[#2563EB] hover:underline">
                Plans â†’
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
