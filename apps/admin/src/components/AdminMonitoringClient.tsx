'use client';

import { Badge, Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface ReadyStatus {
  readonly status?: string;
  readonly database?: string;
}

interface OverviewTelemetry {
  readonly users: number;
  readonly liveTools: number;
  readonly tools: number;
  readonly openTickets: number;
  readonly executions: number;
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

export function AdminMonitoringClient() {
  const [ready, setReady] = useState<ReadyStatus | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [telemetry, setTelemetry] = useState<OverviewTelemetry | null>(null);
  const [lastChecked, setLastChecked] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const probe = useCallback(async (manual = false) => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    const t0 = performance.now();
    try {
      const [r, ov] = await Promise.all([
        adminFetch<ReadyStatus>('/health/ready').catch(() => ({ status: 'unreachable' })),
        adminFetch<OverviewTelemetry>('/admin/overview'),
      ]);
      setLatencyMs(Math.round(performance.now() - t0));
      setReady(r);
      setTelemetry(ov);
      setLastChecked(new Date().toLocaleTimeString());
      if (manual) pushAdminToast('success', 'Health checks refreshed.');
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        setError(err instanceof Error ? err.message : 'Monitoring probe failed.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void probe(false);
  }, [probe]);

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with an admin account to view live monitoring and system health.
      </Notice>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="font-mono text-xs text-ink-muted">
          {lastChecked ? `Last checked: ${lastChecked}` : 'Running health checks...'}
        </div>
        <Button size="sm" variant="secondary" onClick={() => void probe(true)} disabled={loading}>
          {loading ? 'Checking...' : 'Run Health Check'}
        </Button>
      </div>

      {error ? <Notice tone="error" title="Probe Error">{error}</Notice> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-hairline bg-surface p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">API Readiness</div>
          <div className="mt-2 font-display text-2xl font-extrabold text-ink-primary">
            {ready?.status === 'ok' || ready?.status === 'ready' ? 'Healthy' : ready?.status ?? '—'}
          </div>
          <div className="mt-1 font-mono text-xs text-ink-muted">
            {latencyMs !== null ? `RTT: ${latencyMs} ms` : 'Measuring...'}
          </div>
        </div>

        <div className="rounded-2xl border border-hairline bg-surface p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Database</div>
          <div className="mt-2 font-display text-2xl font-extrabold text-ink-primary">
            {telemetry ? 'Connected' : '—'}
          </div>
          <div className="mt-1 font-mono text-xs text-ink-muted">
            {telemetry ? `${telemetry.users} users · ${telemetry.executions} runs` : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-hairline bg-surface p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Object Storage (R2)</div>
          <div className="mt-2 font-display text-2xl font-extrabold text-ink-primary">
            {telemetry?.storage.configured ? 'Connected' : 'Not Set'}
          </div>
          <div className="mt-1 font-mono text-xs text-ink-muted">
            {telemetry ? `${telemetry.storage.fileCount} files · ${(telemetry.storage.totalBytes / (1024 * 1024)).toFixed(2)} MB` : '—'}
          </div>
        </div>

        <div className="rounded-2xl border border-hairline bg-surface p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Open Alerts</div>
          <div className="mt-2 font-display text-2xl font-extrabold text-ink-primary">
            {telemetry ? telemetry.openTickets + (telemetry.security.mfaBypass ? 1 : 0) : '—'}
          </div>
          <div className="mt-1 font-mono text-xs text-ink-muted">
            {telemetry ? `${telemetry.openTickets} tickets` : '—'}
          </div>
        </div>
      </div>

      {telemetry ? (
        <div className="overflow-hidden rounded-2xl border border-hairline bg-surface">
          <div className="border-b border-hairline px-5 py-3.5 font-display text-sm font-bold text-ink-primary">
            Service Matrix
          </div>
          <div className="divide-y divide-hairline text-sm">
            <div className="flex items-center justify-between px-5 py-3.5">
              <span>Tool Registry ({telemetry.liveTools}/{telemetry.tools} live)</span>
              <Badge tone="teal">Operational</Badge>
            </div>
            <div className="flex items-center justify-between px-5 py-3.5">
              <span>Admin TOTP MFA Enforcement</span>
              <Badge tone={telemetry.security.mfaBypass ? 'signal' : 'teal'}>
                {telemetry.security.mfaBypass ? 'Bypassed (Review Env)' : 'Enforced'}
              </Badge>
            </div>
            <div className="flex items-center justify-between px-5 py-3.5">
              <span>Cloudflare Turnstile Bot Defense</span>
              <Badge tone={telemetry.security.turnstileConfigured ? 'teal' : 'neutral'}>
                {telemetry.security.turnstileConfigured ? 'Configured' : 'Not Configured'}
              </Badge>
            </div>
            <div className="flex items-center justify-between px-5 py-3.5">
              <span>R2 File Bucket ({telemetry.storage.bucket ?? 'unset'})</span>
              <Badge tone={telemetry.storage.configured ? 'teal' : 'neutral'}>
                {telemetry.storage.configured ? 'Connected' : 'Missing Env'}
              </Badge>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
