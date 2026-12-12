'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar } from '@toolsphere/ui';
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

interface IncidentRow {
  readonly id: string;
  readonly severity: string;
  readonly source: string;
  readonly title: string;
  readonly status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  readonly createdAt: string;
}

interface AlertRecipientRow {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly severities: readonly string[];
  readonly isActive: boolean;
}

interface DeliveryLogRow {
  readonly id: string;
  readonly channel: string;
  readonly recipient: string;
  readonly subject: string;
  readonly status: string;
  readonly error: string | null;
  readonly createdAt: string;
}

export function AdminMonitoringClient() {
  const [ready, setReady] = useState<ReadyStatus | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [telemetry, setTelemetry] = useState<OverviewTelemetry | null>(null);
  const [incidents, setIncidents] = useState<IncidentRow[]>([]);
  const [recipients, setRecipients] = useState<AlertRecipientRow[]>([]);
  const [deliveryLogs, setDeliveryLogs] = useState<DeliveryLogRow[]>([]);
  const [recName, setRecName] = useState('');
  const [recEmail, setRecEmail] = useState('');
  const [incTotal, setIncTotal] = useState(0);
  const [incPage, setIncPage] = useState(1);
  const [newTitle, setNewTitle] = useState('');
  const [newSource, setNewSource] = useState('api');
  const [newSeverity, setNewSeverity] = useState<'INFO' | 'WARNING' | 'CRITICAL'>('WARNING');
  const [incBusy, setIncBusy] = useState(false);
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
      const [r, ov, incRes, recRes, logRes] = await Promise.all([
        adminFetch<ReadyStatus>('/health/ready').catch(() => ({ status: 'unreachable' })),
        adminFetch<OverviewTelemetry>('/admin/overview'),
        adminFetch<{ incidents: IncidentRow[]; total: number }>(
          `/admin/monitoring/incidents?page=${incPage}&pageSize=${ADMIN_MAX_PAGE_SIZE}`,
        ).catch(() => ({ incidents: [], total: 0 })),
        adminFetch<{ recipients: AlertRecipientRow[] }>('/admin/monitoring/recipients').catch(() => ({ recipients: [] })),
        adminFetch<{ logs: DeliveryLogRow[] }>('/admin/monitoring/delivery-logs?limit=10').catch(() => ({ logs: [] })),
      ]);
      setLatencyMs(Math.round(performance.now() - t0));
      setReady(r);
      setTelemetry(ov);
      setIncidents(incRes.incidents);
      setIncTotal(incRes.total);
      setRecipients(recRes.recipients);
      setDeliveryLogs(logRes.logs);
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
  }, [incPage]);

  async function handleCreateIncident(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setIncBusy(true);
    try {
      await adminFetch('/admin/monitoring/incidents', {
        method: 'POST',
        body: JSON.stringify({ severity: newSeverity, source: newSource, title: newTitle.trim() }),
      });
      setNewTitle('');
      pushAdminToast('success', 'Incident logged.');
      await probe(false);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to log incident.');
    } finally {
      setIncBusy(false);
    }
  }

  async function updateIncident(id: string, status: 'ACKNOWLEDGED' | 'RESOLVED') {
    setIncBusy(true);
    try {
      await adminFetch(`/admin/monitoring/incidents/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      pushAdminToast('success', `Incident marked ${status}.`);
      await probe(false);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update incident.');
    } finally {
      setIncBusy(false);
    }
  }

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

      <div className="space-y-4 rounded-2xl border border-hairline bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-ink-primary">Operational Incidents</h2>
          <span className="font-mono text-xs text-ink-muted">{incTotal} total</span>
        </div>
        <form onSubmit={handleCreateIncident} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <select value={newSeverity} onChange={(e) => setNewSeverity(e.target.value as 'INFO' | 'WARNING' | 'CRITICAL')} className="rounded-md border border-hairline bg-inset px-2.5 py-1.5 font-mono text-xs">
            <option value="INFO">INFO</option>
            <option value="WARNING">WARNING</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
          <input type="text" required value={newSource} onChange={(e) => setNewSource(e.target.value)} placeholder="Source (api, worker, r2)" className="rounded-md border border-hairline bg-inset px-2.5 py-1.5 font-mono text-xs" />
          <input type="text" required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Incident title..." className="rounded-md border border-hairline bg-inset px-2.5 py-1.5 text-xs" />
          <Button size="sm" variant="primary" type="submit" disabled={incBusy}>Log Incident</Button>
        </form>
        <div className="overflow-x-auto rounded-xl border border-hairline">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-hairline text-[11px] uppercase text-ink-muted">
                <th className="px-3 py-2">Severity</th>
                <th className="px-3 py-2">Incident</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {incidents.length === 0 ? (
                <tr><td colSpan={4} className="px-3 py-4 text-center text-ink-muted">No incidents recorded.</td></tr>
              ) : (
                incidents.map((inc) => (
                  <tr key={inc.id} className="border-b border-hairline last:border-none">
                    <td className="px-3 py-2 font-mono"><Badge tone={inc.severity === 'CRITICAL' ? 'signal' : 'neutral'}>{inc.severity}</Badge></td>
                    <td className="px-3 py-2"><span className="font-semibold">{inc.title}</span> <span className="font-mono text-ink-muted">({inc.source})</span></td>
                    <td className="px-3 py-2"><Badge tone={inc.status === 'RESOLVED' ? 'teal' : 'signal'}>{inc.status}</Badge></td>
                    <td className="flex gap-1.5 px-3 py-2">
                      {inc.status === 'OPEN' ? <Button size="sm" onClick={() => void updateIncident(inc.id, 'ACKNOWLEDGED')} disabled={incBusy}>Ack</Button> : null}
                      {inc.status !== 'RESOLVED' ? <Button size="sm" variant="primary" onClick={() => void updateIncident(inc.id, 'RESOLVED')} disabled={incBusy}>Resolve</Button> : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <PaginationBar page={incPage} pageSize={ADMIN_MAX_PAGE_SIZE} totalCount={incTotal} loading={loading} onPageChange={setIncPage} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-2xl border border-hairline bg-surface p-5">
          <h2 className="font-display text-sm font-bold text-ink-primary">Alert Recipients ({recipients.length})</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setIncBusy(true);
              try {
                await adminFetch('/admin/monitoring/recipients', {
                  method: 'POST',
                  body: JSON.stringify({ name: recName.trim(), email: recEmail.trim(), severities: ['WARNING', 'CRITICAL'], isActive: true }),
                });
                setRecName('');
                setRecEmail('');
                pushAdminToast('success', 'Alert recipient added.');
                await probe(false);
              } catch (err) {
                pushAdminToast('error', err instanceof Error ? err.message : 'Failed to add recipient.');
              } finally {
                setIncBusy(false);
              }
            }}
            className="flex flex-wrap gap-2"
          >
            <input type="text" required value={recName} onChange={(e) => setRecName(e.target.value)} placeholder="Name" className="min-w-[120px] flex-1 rounded-md border border-hairline bg-inset px-2.5 py-1.5 text-xs" />
            <input type="email" required value={recEmail} onChange={(e) => setRecEmail(e.target.value)} placeholder="ops@example.com" className="min-w-[160px] flex-1 rounded-md border border-hairline bg-inset px-2.5 py-1.5 font-mono text-xs" />
            <Button size="sm" variant="primary" type="submit" disabled={incBusy}>Add</Button>
          </form>
          <div className="space-y-2 text-xs">
            {recipients.length === 0 ? (
              <p className="text-ink-muted">No alert recipients configured.</p>
            ) : (
              recipients.map((rec) => (
                <div key={rec.id} className="flex items-center justify-between gap-2 rounded-lg border border-hairline bg-inset px-3 py-2">
                  <div>
                    <div className="font-semibold">{rec.name}</div>
                    <div className="font-mono text-[11px] text-ink-muted">{rec.email}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={incBusy}
                      onClick={async () => {
                        setIncBusy(true);
                        try {
                          const res = await adminFetch<{ ok: boolean; error?: string }>(
                            `/admin/monitoring/recipients/${rec.id}/test`,
                            { method: 'POST' },
                          );
                          pushAdminToast(
                            res.ok ? 'success' : 'error',
                            res.ok ? `Test alert sent to ${rec.email}.` : res.error ?? 'Test alert failed.',
                          );
                          await probe(false);
                        } catch (err) {
                          pushAdminToast('error', err instanceof Error ? err.message : 'Test alert failed.');
                        } finally {
                          setIncBusy(false);
                        }
                      }}
                    >
                      Test
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => void adminFetch(`/admin/monitoring/recipients/${rec.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !rec.isActive }) }).then(() => probe(false))}
                    >
                      {rec.isActive ? 'Mute' : 'Enable'}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => void adminFetch(`/admin/monitoring/recipients/${rec.id}`, { method: 'DELETE' }).then(() => probe(false))}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-hairline bg-surface p-5">
          <h2 className="font-display text-sm font-bold text-ink-primary">Recent Delivery Logs ({deliveryLogs.length})</h2>
          <div className="space-y-2 text-xs">
            {deliveryLogs.length === 0 ? (
              <p className="text-ink-muted">No email/alert delivery logs recorded yet.</p>
            ) : (
              deliveryLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-2 rounded-lg border border-hairline bg-inset px-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{log.subject}</div>
                    <div className="truncate font-mono text-[10px] text-ink-muted">{log.recipient} · {new Date(log.createdAt).toLocaleString()}</div>
                  </div>
                  <Badge tone={log.status === 'SENT' ? 'teal' : 'signal'}>{log.status}</Badge>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
