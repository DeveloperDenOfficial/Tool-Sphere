'use client';

import { Badge, Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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

type HubCategory = 'ALL' | 'OPERATIONS' | 'SECURITY' | 'CONTENT' | 'PLATFORM';

interface HubModule {
  readonly label: string;
  readonly desc: string;
  readonly href: string;
  readonly cat: Exclude<HubCategory, 'ALL'>;
  readonly alertCheck?: (s: OverviewStats) => boolean;
}

interface AttentionItem {
  readonly id: string;
  readonly severity: 'CRITICAL' | 'WARNING';
  readonly label: string;
  readonly detail: string;
  readonly href: string;
}

const HUB_TABS: ReadonlyArray<{ id: HubCategory; label: string }> = [
  { id: 'ALL', label: 'All Modules' },
  { id: 'OPERATIONS', label: 'Operations' },
  { id: 'SECURITY', label: 'Security & Vault' },
  { id: 'CONTENT', label: 'CMS & SEO' },
  { id: 'PLATFORM', label: 'Platform & AI' },
];

const HUB_MODULES: ReadonlyArray<HubModule> = [
  { label: 'Users & 360° Dossier', desc: 'Accounts, signup windows, 2FA & credits', href: '/users', cat: 'OPERATIONS' },
  { label: 'Support Queue', desc: 'Customer tickets & threaded replies', href: '/support', cat: 'OPERATIONS', alertCheck: (s) => s.openTickets > 0 },
  { label: 'Plans & Billing', desc: 'Pricing tiers, subscriptions & Paddle MoR', href: '/plans', cat: 'OPERATIONS' },
  { label: 'Tool Registry', desc: 'Publish, configure & toggle live tools', href: '/registry', cat: 'PLATFORM' },
  { label: 'AI Support & Governance', desc: 'Multi-slot failover, sandbox & knowledge', href: '/ai-support', cat: 'PLATFORM' },
  { label: 'Monitoring & Alerts', desc: 'Health checks, incidents & alert routing', href: '/monitoring', cat: 'PLATFORM' },
  { label: 'API Keys & SMTP Vault', desc: 'Resend, SMTP, Telegram, R2 & secrets', href: '/settings/api-keys', cat: 'SECURITY', alertCheck: (s) => !s.storage.configured },
  { label: 'System Variables & 2FA', desc: 'Runtime config & staff MFA policy', href: '/settings/variables', cat: 'SECURITY', alertCheck: (s) => s.security.mfaBypass },
  { label: 'Email & SMTP Delivery', desc: 'Transport settings & delivery logs', href: '/settings/email', cat: 'SECURITY' },
  { label: 'Audit Logs', desc: 'Immutable admin & security action trail', href: '/audit', cat: 'SECURITY' },
  { label: 'Branding & Storefront', desc: 'Logos, PWA icons, nav & live previews', href: '/cms-appearance/branding', cat: 'CONTENT' },
  { label: 'CMS Legal & Info Pages', desc: 'Markdown pages, revisions & publishing', href: '/cms-appearance/pages', cat: 'CONTENT' },
  { label: 'Site Announcements', desc: 'Banners, audience targeting & schedules', href: '/cms-appearance/announcements', cat: 'CONTENT' },
  { label: 'Languages & Translations', desc: 'Auto-translate chain & 68 world locales', href: '/languages', cat: 'CONTENT' },
  { label: 'SEO & AI Search', desc: 'Sitemaps, metadata, redirects & audits', href: '/seo', cat: 'CONTENT' },
];

export function AdminOverviewClient() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [days, setDays] = useState<7 | 14 | 30>(7);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);
  const [activeCat, setActiveCat] = useState<HubCategory>('ALL');
  const [hubSearch, setHubSearch] = useState('');

  const load = useCallback(
    async (rangeDays: 7 | 14 | 30 = days) => {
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
    },
    [days],
  );

  useEffect(() => {
    void load(days);
  }, [load, days]);

  const attentionItems = useMemo<AttentionItem[]>(() => {
    if (!stats) return [];
    const items: AttentionItem[] = [];
    if (stats.security.mfaBypass) {
      items.push({
        id: 'mfa',
        severity: 'CRITICAL',
        label: 'Admin MFA Bypass Active',
        detail: 'ADMIN_BYPASS_MFA is enabled. Disable it before public production launch.',
        href: '/settings/variables',
      });
    }
    if (stats.openTickets > 0) {
      items.push({
        id: 'tickets',
        severity: 'WARNING',
        label: `${stats.openTickets} Open Support Ticket${stats.openTickets === 1 ? '' : 's'}`,
        detail: 'Customer inquiries are awaiting an administrative response.',
        href: '/support',
      });
    }
    if (!stats.storage.configured) {
      items.push({
        id: 'r2',
        severity: 'WARNING',
        label: 'Cloudflare R2 Not Configured',
        detail: 'Logo/asset uploads and persistent tool file storage require R2 credentials.',
        href: '/settings/api-keys',
      });
    }
    if (!stats.security.turnstileConfigured) {
      items.push({
        id: 'turnstile',
        severity: 'WARNING',
        label: 'Bot Protection Inactive',
        detail: 'Cloudflare Turnstile keys are not configured for login and public forms.',
        href: '/settings/api-keys',
      });
    }
    return items;
  }, [stats]);

  const filteredModules = useMemo(() => {
    const q = hubSearch.trim().toLowerCase();
    return HUB_MODULES.filter((m) => {
      if (activeCat !== 'ALL' && m.cat !== activeCat) return false;
      if (!q) return true;
      return m.label.toLowerCase().includes(q) || m.desc.toLowerCase().includes(q);
    });
  }, [activeCat, hubSearch]);

  if (unauth) {
    return (
      <div className="mx-auto max-w-lg pearl-card p-8 text-center">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-xl bg-[#0071e7]/12 font-mono text-sm font-bold text-[#0071e7]">
          TS
        </div>
        <h2 className="font-display text-xl font-bold text-[var(--fg)]">Admin Sign-In Required</h2>
        <p className="mt-2 text-sm text-[var(--fg-muted)]">
          Authenticate with your administrator account to view live platform telemetry, manage tools, and inspect security logs.
        </p>
        <div className="mt-5">
          <Link href="/login">
            <Button size="md" variant="primary">
              Go to Admin Sign In →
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
            <div key={i} className="h-32 animate-pulse pearl-card p-5" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="h-72 animate-pulse pearl-card lg:col-span-7" />
          <div className="h-72 animate-pulse pearl-card lg:col-span-5" />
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
      {/* Executive Header Toolbar */}
      <div className="pearl-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={stats.security.mfaBypass ? 'signal' : 'teal'}>
            {stats.security.mfaBypass ? 'MFA Bypassed (Dev Flag)' : 'TOTP MFA Enforced'}
          </Badge>
          <Badge tone={stats.storage.configured ? 'teal' : 'neutral'}>
            {stats.storage.configured ? `R2: ${stats.storage.bucket}` : 'R2 Not Configured'}
          </Badge>
          <Badge tone={stats.security.turnstileConfigured ? 'teal' : 'neutral'}>
            {stats.security.turnstileConfigured ? 'Turnstile Active' : 'Turnstile Unset'}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {([7, 14, 30] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`cursor-pointer rounded-full px-3 py-1 font-mono text-xs font-semibold transition-colors ${
                days === d
                  ? 'bg-[#0071e7] text-white'
                  : 'glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              {d}d
            </button>
          ))}
          <button
            type="button"
            onClick={() => void load(days)}
            className="btn-sovereign px-4 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            Refresh Telemetry
          </button>
        </div>
      </div>

      {/* Action-Required Attention Strip (GCS parity) */}
      {attentionItems.length > 0 ? (
        <section className="pearl-card p-5 space-y-3 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Action Required ({attentionItems.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {attentionItems.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="glass-inset-panel p-3 flex items-start justify-between gap-3 hover:ring-1 hover:ring-[#0071e7]/40 transition-all"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        item.severity === 'CRITICAL' ? 'bg-rose-500' : 'bg-amber-500'
                      }`}
                    />
                    <span className="text-xs font-bold text-[var(--fg)]">{item.label}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--fg-muted)]">{item.detail}</p>
                </div>
                <span className="text-xs font-semibold text-[#0071e7] shrink-0">Fix →</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="pearl-card p-5 transition-all hover:ring-1 hover:ring-[#0071e7]/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-muted)]">Total Users</span>
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#0071e7]/12 text-[#0071e7]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
              </svg>
            </span>
          </div>
          <div className="mt-3 font-display text-3xl font-extrabold font-mono tracking-tight text-[var(--fg)]">
            {stats.users.toLocaleString()}
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>{stats.admins} admin account(s)</span>
            <Link href="/users" className="font-semibold text-[#0071e7] hover:underline">
              Manage →
            </Link>
          </div>
        </div>

        <div className="pearl-card p-5 transition-all hover:ring-1 hover:ring-[#0071e7]/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-muted)]">Live Tools</span>
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2 2 7l10 5 10-5-10-5Z" />
                <path d="m2 17 10 5 10-5" />
                <path d="m2 12 10 5 10-5" />
              </svg>
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="font-display text-3xl font-extrabold font-mono tracking-tight text-[var(--fg)]">
              {stats.liveTools}
            </span>
            <span className="font-mono text-sm text-[var(--fg-muted)]">/ {stats.tools}</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${livePct}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>{stats.indexableCategories}/{stats.categories} indexable</span>
            <Link href="/registry" className="font-semibold text-[#0071e7] hover:underline">
              Registry →
            </Link>
          </div>
        </div>

        <div className="pearl-card p-5 transition-all hover:ring-1 hover:ring-[#0071e7]/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-muted)]">Tool Executions</span>
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-400">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
            </span>
          </div>
          <div className="mt-3 font-display text-3xl font-extrabold font-mono tracking-tight text-[var(--fg)]">
            {stats.executions.toLocaleString()}
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>{stats.activeSubscriptions} active subscription(s)</span>
            <Link href="/plans" className="font-semibold text-[#0071e7] hover:underline">
              Plans →
            </Link>
          </div>
        </div>

        <div className="pearl-card p-5 transition-all hover:ring-1 hover:ring-[#0071e7]/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-muted)]">Open Tickets</span>
            <span
              className={`grid h-8 w-8 place-items-center rounded-lg ${
                stats.openTickets > 0
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : 'bg-amber-500/12 text-amber-600 dark:text-amber-400'
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </span>
          </div>
          <div className="mt-3 font-display text-3xl font-extrabold font-mono tracking-tight text-[var(--fg)]">
            {stats.openTickets}
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-[var(--fg-muted)]">
            <span>{stats.openTickets === 0 ? 'Queue clear' : 'Needs response'}</span>
            <Link href="/support" className="font-semibold text-[#0071e7] hover:underline">
              Queue →
            </Link>
          </div>
        </div>
      </div>

      {/* Historical Chart (Live PostgreSQL) */}
      {stats.series && stats.series.length > 0 ? (
        <div className="pearl-card p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-[var(--fg)]">
              Historical Activity (Last {days} Days — Live PostgreSQL)
            </h2>
            <span className="font-mono text-[11px] text-[var(--fg-muted)]">Executions (blue) · New Users (teal)</span>
          </div>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${stats.series.length}, minmax(0, 1fr))` }}>
            {(() => {
              const maxVal = Math.max(1, ...stats.series!.map((p) => Math.max(p.executions, p.users)));
              return stats.series!.map((pt) => (
                <div
                  key={pt.date}
                  className="flex flex-col items-center gap-1"
                  title={`${pt.date}: ${pt.executions} execs, ${pt.users} users`}
                >
                  <div className="flex h-24 w-full items-end justify-center gap-0.5 rounded-lg glass-inset-panel p-1">
                    <div
                      className="w-1/2 rounded-t bg-[#0071e7]"
                      style={{ height: `${Math.max(4, Math.round((pt.executions / maxVal) * 100))}%` }}
                    />
                    <div
                      className="w-1/2 rounded-t bg-teal-500"
                      style={{ height: `${Math.max(4, Math.round((pt.users / maxVal) * 100))}%` }}
                    />
                  </div>
                  <span className="hidden font-mono text-[9px] text-[var(--fg-muted)] sm:block">
                    {pt.date.slice(5)}
                  </span>
                </div>
              ));
            })()}
          </div>
        </div>
      ) : null}

      {/* Executive Module Hub Directory (GCS parity with category tabs & alert indicators) */}
      <section className="pearl-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-[var(--fg)]">Control Hub Modules</h2>
            <p className="text-xs text-[var(--fg-muted)]">Jump directly into any administrative surface</p>
          </div>
          <input
            type="search"
            value={hubSearch}
            onChange={(e) => setHubSearch(e.target.value)}
            placeholder="Filter modules..."
            className="h-8 w-52 rounded-full glass-inset-panel px-3 text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {HUB_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveCat(tab.id)}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeCat === tab.id
                  ? 'bg-[#0071e7] text-white'
                  : 'glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
          {filteredModules.map((mod) => {
            const hasAlert = mod.alertCheck ? mod.alertCheck(stats) : false;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="group glass-inset-panel p-3.5 transition-all hover:-translate-y-0.5 hover:ring-1 hover:ring-[#0071e7]/50"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--fg)] group-hover:text-[#0071e7]">
                    {mod.label}
                  </span>
                  {hasAlert ? (
                    <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" title="Needs attention" />
                  ) : (
                    <span aria-hidden="true" className="text-xs text-[var(--fg-muted)] group-hover:text-[#0071e7]">→</span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-[var(--fg-muted)] leading-snug">{mod.desc}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Operational Split: Recent Audit Feed + System Health */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="pearl-card overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--fg)]">Recent Audit Activity</h2>
              <p className="text-xs text-[var(--fg-muted)]">Latest immutable admin &amp; security events</p>
            </div>
            <Link href="/audit" className="text-xs font-semibold text-[#0071e7] hover:underline">
              View all →
            </Link>
          </div>

          {logs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--fg-muted)]">
              No recent audit events recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {logs.map((row) => (
                <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-semibold text-[var(--fg)]">{row.action}</span>
                    <div className="text-xs text-[var(--fg-muted)]">
                      {row.entityType}
                      {row.entityId ? ` · ${row.entityId.slice(0, 8)}` : ''}
                      {row.ipAddress ? ` · ${row.ipAddress}` : ''}
                    </div>
                  </div>
                  <span className="whitespace-nowrap font-mono text-[11px] text-[var(--fg-muted)]">
                    {new Date(row.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="pearl-card overflow-hidden lg:col-span-5">
          <div className="border-b border-[var(--border)] px-5 py-4">
            <h2 className="font-display text-base font-bold text-[var(--fg)]">System Health &amp; Posture</h2>
            <p className="text-xs text-[var(--fg-muted)]">Live infrastructure &amp; configuration status</p>
          </div>

          <div className="divide-y divide-[var(--border)] text-sm">
            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <div className="font-medium text-[var(--fg)]">Admin MFA</div>
                <div className="text-xs text-[var(--fg-muted)]">TOTP protection for privileged routes</div>
              </div>
              <Badge tone={stats.security.mfaBypass ? 'signal' : 'teal'}>
                {stats.security.mfaBypass ? 'Bypassed' : 'Enforced'}
              </Badge>
            </div>

            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <div className="font-medium text-[var(--fg)]">Bot Protection</div>
                <div className="text-xs text-[var(--fg-muted)]">Cloudflare Turnstile verification</div>
              </div>
              <Badge tone={stats.security.turnstileConfigured ? 'teal' : 'neutral'}>
                {stats.security.turnstileConfigured ? 'Active' : 'Not Set'}
              </Badge>
            </div>

            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <div className="font-medium text-[var(--fg)]">Object Storage (R2)</div>
                <div className="text-xs text-[var(--fg-muted)]">
                  {stats.storage.fileCount} file(s) · {(stats.storage.totalBytes / (1024 * 1024)).toFixed(2)} MB
                </div>
              </div>
              <Badge tone={stats.storage.configured ? 'teal' : 'neutral'}>
                {stats.storage.configured ? 'Connected' : 'Missing Env'}
              </Badge>
            </div>

            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <div className="font-medium text-[var(--fg)]">CMS &amp; SEO Redirects</div>
                <div className="text-xs text-[var(--fg-muted)]">
                  {stats.cmsPages} page(s) · {stats.activeRedirects} active rule(s)
                </div>
              </div>
              <Link href="/cms-appearance/pages" className="text-xs font-semibold text-[#0071e7] hover:underline">
                Manage →
              </Link>
            </div>

            <div className="flex items-center justify-between px-5 py-3.5">
              <div>
                <div className="font-medium text-[var(--fg)]">Billing (Paddle MoR)</div>
                <div className="text-xs text-[var(--fg-muted)]">{stats.activeSubscriptions} active subscription(s)</div>
              </div>
              <Link href="/plans" className="text-xs font-semibold text-[#0071e7] hover:underline">
                Plans →
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
