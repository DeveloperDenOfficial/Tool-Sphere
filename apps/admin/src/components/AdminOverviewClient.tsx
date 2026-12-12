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

export function AdminOverviewClient() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const data = await adminFetch<OverviewStats>('/admin/overview');
      setStats(data);
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load overview.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (unauth) {
    return (
      <Notice
        tone="info"
        title="Admin sign-in required"
        action={
          <Link href="/login">
            <Button size="sm" variant="primary">
              Sign In
            </Button>
          </Link>
        }
      >
        Sign in with your Super Admin account to access live platform telemetry and management controls.
      </Notice>
    );
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-hairline bg-surface p-8 text-center font-mono text-xs text-ink-muted">
        Loading live platform metrics...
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

  const cards = [
    { label: 'Total Users', value: String(stats.users), sub: `${stats.admins} admin(s)`, href: '/users', linkLabel: 'Manage users →' },
    { label: 'Live Tools', value: `${stats.liveTools} / ${stats.tools}`, sub: `${stats.indexableCategories}/${stats.categories} indexable categories`, href: '/registry', linkLabel: 'Edit registry →' },
    { label: 'Tool Executions', value: String(stats.executions), sub: 'Tracked workspace runs', href: '/audit', linkLabel: 'View audit log →' },
    { label: 'Open Tickets', value: String(stats.openTickets), sub: 'Support queue', href: '/support', linkLabel: 'Open tickets →' },
    { label: 'CMS & Redirects', value: String(stats.cmsPages), sub: `${stats.activeRedirects} active redirect(s)`, href: '/cms', linkLabel: 'Manage CMS →' },
    { label: 'Active Subscriptions', value: String(stats.activeSubscriptions), sub: 'Paddle MoR', href: '/plans', linkLabel: 'Manage plans →' },
    {
      label: 'Object Storage (R2)',
      value: stats.storage.configured ? 'Connected' : 'Not Configured',
      sub: `${stats.storage.fileCount} file(s) · ${(stats.storage.totalBytes / (1024 * 1024)).toFixed(2)} MB`,
      href: '/plans',
      linkLabel: 'Storage info',
    },
    {
      label: 'Security Posture',
      value: stats.security.mfaBypass ? 'MFA Bypassed' : 'MFA Enforced',
      sub: stats.security.turnstileConfigured ? 'Turnstile active' : 'Turnstile not set',
      href: '/audit',
      linkLabel: 'Security logs →',
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => void load()}>
          Refresh Stats
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-xl border border-hairline bg-surface p-4">
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{card.label}</div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-ink-primary">{card.value}</div>
            <div className="mt-1 text-xs text-ink-muted">{card.sub}</div>
            <Link href={card.href} className="mt-3 inline-block text-xs font-semibold text-signal-text hover:underline">
              {card.linkLabel}
            </Link>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Badge tone={stats.security.mfaBypass ? 'signal' : 'teal'}>
          {stats.security.mfaBypass ? 'WARNING: ADMIN_BYPASS_MFA=true' : 'TOTP MFA Enforced'}
        </Badge>
        <Badge tone={stats.storage.configured ? 'teal' : 'neutral'}>
          {stats.storage.configured ? `R2 Bucket: ${stats.storage.bucket}` : 'R2 Env Vars Missing'}
        </Badge>
      </div>
    </div>
  );
}
