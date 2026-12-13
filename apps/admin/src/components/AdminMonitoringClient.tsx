'use client';

import { ADMIN_MAX_PAGE_SIZE, PaginationBar } from '@toolsphere/ui';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

type MonitoringTab =
  | 'OVERVIEW'
  | 'PLATFORM'
  | 'HEALTH'
  | 'INCIDENTS'
  | 'RECIPIENTS'
  | 'ALERTS'
  | 'DELIVERY_LOG';

const TABS: Array<{ id: MonitoringTab; label: string }> = [
  { id: 'OVERVIEW', label: '1. Overview' },
  { id: 'PLATFORM', label: '2. Platform Stats' },
  { id: 'HEALTH', label: '3. System Health' },
  { id: 'INCIDENTS', label: '4. Error & Incidents' },
  { id: 'RECIPIENTS', label: '5. Recipients' },
  { id: 'ALERTS', label: '6. Alert Config' },
  { id: 'DELIVERY_LOG', label: '7. Alert Delivery Log' },
];

const CATEGORY_LABELS: Record<string, string> = {
  CRITICAL_SYSTEM: 'Critical System Failures',
  BACKEND_API: 'Backend / API Errors',
  DATABASE: 'Database Outages',
  FRONTEND_USER: 'User Frontend Errors',
  ADMIN_PANEL: 'Admin Panel Errors',
  AUTH: 'Auth / Login Failures',
  AI_PROVIDER: 'AI Provider Failures',
  TOOL_EXECUTION: 'Tool Execution Failures',
  STORAGE_R2: 'R2 Storage Failures',
  EMAIL_SMTP: 'Email / SMTP Failures',
};

interface HealthData {
  status: 'HEALTHY' | 'DEGRADED';
  checkedAt: string;
  process: {
    nodeVersion: string;
    uptimeSeconds: number;
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
  };
  database: { status: 'UP' | 'DOWN'; latencyMs: number };
  counters: {
    openIncidents: number;
    criticalIncidents: number;
    failedDeliveries: number;
    totalUsers: number;
    totalTools: number;
    totalExecs: number;
  };
}

interface AlertConfigData {
  minSeverity: 'INFO' | 'WARNING' | 'CRITICAL';
  cooldownMinutes: number;
  notifyOnResolve: boolean;
  categoriesJson: Record<string, boolean>;
}

interface IncidentRow {
  id: string;
  severity: string;
  source: string;
  title: string;
  status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
  createdAt: string;
}

interface RecipientRow {
  id: string;
  name: string;
  email: string;
  severities: string[];
  isActive: boolean;
}

interface DeliveryLogRow {
  id: string;
  channel: string;
  recipient: string;
  subject: string;
  status: string;
  error: string | null;
  createdAt: string;
}

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}h ${m}m ${s}s`;
}

export function AdminMonitoringClient() {
  const [activeTab, setActiveTab] = useState<MonitoringTab>('OVERVIEW');
  const [health, setHealth] = useState<HealthData | null>(null);
  const [alertConfig, setAlertConfig] = useState<AlertConfigData | null>(null);
  const [incidents, setIncidents] = useState<IncidentRow[]>([]);
  const [incTotal, setIncTotal] = useState(0);
  const [incPage, setIncPage] = useState(1);
  const [recipients, setRecipients] = useState<RecipientRow[]>([]);
  const [logs, setLogs] = useState<DeliveryLogRow[]>([]);
  const [logPage, setLogPage] = useState(1);

  const [newTitle, setNewTitle] = useState('');
  const [newSource, setNewSource] = useState('api');
  const [newSeverity, setNewSeverity] = useState<'INFO' | 'WARNING' | 'CRITICAL'>('WARNING');
  const [recName, setRecName] = useState('');
  const [recEmail, setRecEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [incStatusFilter, setIncStatusFilter] = useState<'ALL' | 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED'>('ALL');
  const [incSeverityFilter, setIncSeverityFilter] = useState<'ALL' | 'INFO' | 'WARNING' | 'CRITICAL'>('ALL');
  const [logStatusFilter, setLogStatusFilter] = useState<'ALL' | 'SENT' | 'FAILED'>('ALL');

  const loadAll = useCallback(async () => {
    try {
      const [h, ac, inc, rec, dl] = await Promise.all([
        adminFetch<HealthData>('/admin/monitoring/health'),
        adminFetch<AlertConfigData>('/admin/monitoring/alert-config'),
        adminFetch<{ incidents: IncidentRow[]; total: number }>(
          `/admin/monitoring/incidents?page=${incPage}&pageSize=${ADMIN_MAX_PAGE_SIZE}`,
        ),
        adminFetch<{ recipients: RecipientRow[] }>('/admin/monitoring/recipients'),
        adminFetch<{ logs: DeliveryLogRow[] }>('/admin/monitoring/delivery-logs').catch(() => ({
          logs: [],
        })),
      ]);
      setHealth(h);
      setAlertConfig(ac);
      setIncidents(inc.incidents ?? []);
      setIncTotal(inc.total ?? 0);
      setRecipients(rec.recipients ?? []);
      setLogs(dl.logs ?? []);
    } catch (e) {
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load monitoring data');
    }
  }, [incPage]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCreateIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/admin/monitoring/incidents', {
        method: 'POST',
        body: JSON.stringify({ title: newTitle, source: newSource, severity: newSeverity }),
      });
      setNewTitle('');
      pushAdminToast('success', 'Incident logged');
      await loadAll();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to create incident');
    }
  };

  const handleIncidentStatus = async (id: string, status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED') => {
    try {
      await adminFetch(`/admin/monitoring/incidents/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      pushAdminToast('success', `Incident marked ${status}`);
      await loadAll();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleAddRecipient = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/admin/monitoring/recipients', {
        method: 'POST',
        body: JSON.stringify({ name: recName, email: recEmail, severities: ['WARNING', 'CRITICAL'] }),
      });
      setRecName('');
      setRecEmail('');
      pushAdminToast('success', 'Alert recipient added');
      await loadAll();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to add recipient');
    }
  };

  const handleTestRecipient = async (id: string) => {
    try {
      await adminFetch(`/admin/monitoring/recipients/${id}/test`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      pushAdminToast('success', 'Test alert dispatched');
      await loadAll();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Test alert failed');
    }
  };

  const handleDeleteRecipient = async (id: string) => {
    try {
      await adminFetch(`/admin/monitoring/recipients/${id}`, { method: 'DELETE' });
      pushAdminToast('success', 'Recipient removed');
      await loadAll();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleSaveAlertConfig = async () => {
    if (!alertConfig) return;
    setSaving(true);
    try {
      await adminFetch('/admin/monitoring/alert-config', {
        method: 'PUT',
        body: JSON.stringify(alertConfig),
      });
      pushAdminToast('success', 'Alert configuration saved');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      void loadAll();
    }, 30_000);
    return () => window.clearInterval(id);
  }, [autoRefresh, loadAll]);

  const filteredIncidents = incidents.filter((inc) => {
    if (incStatusFilter !== 'ALL' && inc.status !== incStatusFilter) return false;
    if (incSeverityFilter !== 'ALL' && inc.severity !== incSeverityFilter) return false;
    return true;
  });
  const filteredLogs = logs.filter((l) =>
    logStatusFilter === 'ALL' ? true : l.status.toUpperCase() === logStatusFilter,
  );
  const logSlice = filteredLogs.slice(
    (logPage - 1) * ADMIN_MAX_PAGE_SIZE,
    logPage * ADMIN_MAX_PAGE_SIZE,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--fg)]">System Health &amp; Alerts</h1>
          <p className="text-xs text-[var(--fg-muted)] mt-1">
            Live infrastructure diagnostics, incident triage, alert routing, and delivery logs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--fg-muted)]">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#0071e7]"
            />
            Live 30s
          </label>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="btn-sovereign px-4 py-2 text-xs"
          >
            Refresh Telemetry
          </button>
        </div>
      </div>

      <nav
        aria-label="Monitoring sections"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1.5"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === t.id
                ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-sm border border-[var(--border)]'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {activeTab === 'OVERVIEW' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="pearl-card p-4">
              <div className="text-[11px] text-[var(--fg-muted)]">Overall Status</div>
              <div
                className={`mt-2 text-lg font-bold ${
                  health?.status === 'HEALTHY' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {health?.status ?? 'LOADING'}
              </div>
            </div>
            <div className="pearl-card p-4">
              <div className="text-[11px] text-[var(--fg-muted)]">Open Incidents</div>
              <div className="mt-2 text-2xl font-bold text-[var(--fg)]">
                {health?.counters.openIncidents ?? 0}
              </div>
            </div>
            <div className="pearl-card p-4">
              <div className="text-[11px] text-[var(--fg-muted)]">DB Ping Latency</div>
              <div className="mt-2 text-2xl font-bold text-[var(--fg)]">
                {health ? `${health.database.latencyMs}ms` : '—'}
              </div>
            </div>
            <div className="pearl-card p-4">
              <div className="text-[11px] text-[var(--fg-muted)]">Failed Deliveries</div>
              <div className="mt-2 text-2xl font-bold text-rose-700 dark:text-rose-400">
                {health?.counters.failedDeliveries ?? 0}
              </div>
            </div>
          </div>

          <section className="pearl-card p-5 space-y-3">
            <h2 className="text-sm font-bold text-[var(--fg)]">Recent Incidents</h2>
            {incidents.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)] py-3">No incidents recorded.</p>
            ) : (
              incidents.slice(0, 5).map((inc) => (
                <div
                  key={inc.id}
                  className="flex flex-wrap items-center justify-between gap-2 glass-inset-panel px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-[var(--fg)]">
                    [{inc.severity}] {inc.title}
                  </span>
                  <span className="text-[var(--fg-muted)]">{inc.status}</span>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {activeTab === 'PLATFORM' && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[
            { label: 'Total Users', value: health?.counters.totalUsers ?? 0 },
            { label: 'Total Tools', value: health?.counters.totalTools ?? 0 },
            { label: 'Total Executions', value: health?.counters.totalExecs ?? 0 },
            { label: 'Open Incidents', value: health?.counters.openIncidents ?? 0 },
            { label: 'Critical Incidents', value: health?.counters.criticalIncidents ?? 0 },
            { label: 'Active Alert Recipients', value: recipients.filter((r) => r.isActive).length },
          ].map((item) => (
            <div
              key={item.label}
              className="pearl-card p-5"
            >
              <div className="text-xs text-[var(--fg-muted)]">{item.label}</div>
              <div className="mt-2 text-3xl font-bold text-[var(--fg)]">{item.value}</div>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'HEALTH' && health && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="pearl-card p-5 space-y-2 text-xs">
            <h2 className="text-sm font-bold text-[var(--fg)] mb-2">API Process Runtime</h2>
            <div className="flex justify-between">
              <span className="text-[var(--fg-muted)]">Node Version</span>
              <span className="font-mono text-[var(--fg)]">{health.process.nodeVersion}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--fg-muted)]">Uptime</span>
              <span className="font-mono text-[var(--fg)]">
                {formatUptime(health.process.uptimeSeconds)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--fg-muted)]">RSS Memory</span>
              <span className="font-mono text-[var(--fg)]">{health.process.rssMb} MB</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--fg-muted)]">Heap Used / Total</span>
              <span className="font-mono text-[var(--fg)]">
                {health.process.heapUsedMb} / {health.process.heapTotalMb} MB (
                {health.process.heapTotalMb > 0
                  ? Math.round((health.process.heapUsedMb / health.process.heapTotalMb) * 100)
                  : 0}
                %)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
              <div
                className={`h-full rounded-full transition-all ${
                  health.process.heapTotalMb > 0 &&
                  health.process.heapUsedMb / health.process.heapTotalMb > 0.85
                    ? 'bg-rose-500'
                    : health.process.heapTotalMb > 0 &&
                        health.process.heapUsedMb / health.process.heapTotalMb > 0.65
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{
                  width: `${
                    health.process.heapTotalMb > 0
                      ? Math.min(100, Math.round((health.process.heapUsedMb / health.process.heapTotalMb) * 100))
                      : 0
                  }%`,
                }}
              />
            </div>
          </section>
          <section className="pearl-card p-5 space-y-2 text-xs">
            <h2 className="text-sm font-bold text-[var(--fg)] mb-2">Database Probe</h2>
            <div className="flex justify-between">
              <span className="text-[var(--fg-muted)]">PostgreSQL Status</span>
              <span
                className={`font-bold ${
                  health.database.status === 'UP' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {health.database.status}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--fg-muted)]">Query Latency (SELECT 1)</span>
              <span className="font-mono text-[var(--fg)]">{health.database.latencyMs} ms</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--fg-muted)]">Checked At</span>
              <span className="font-mono text-[var(--fg)]">
                {new Date(health.checkedAt).toLocaleTimeString()}
              </span>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'INCIDENTS' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleCreateIncident(e)}
            className="pearl-card p-5 grid grid-cols-1 md:grid-cols-4 gap-3"
          >
            <input
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Incident title"
              className="glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            />
            <input
              value={newSource}
              onChange={(e) => setNewSource(e.target.value)}
              placeholder="Source (e.g. api, worker)"
              className="glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            />
            <select
              value={newSeverity}
              onChange={(e) =>
                setNewSeverity(e.target.value as 'INFO' | 'WARNING' | 'CRITICAL')
              }
              className="glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            >
              <option value="INFO">INFO</option>
              <option value="WARNING">WARNING</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
            <button
              type="submit"
              className="btn-sovereign px-4 py-2 text-xs font-semibold text-white"
            >
              + Log Incident
            </button>
          </form>

          <section className="pearl-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'OPEN', 'ACKNOWLEDGED', 'RESOLVED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setIncStatusFilter(st)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                      incStatusFilter === st
                        ? 'bg-[#0071e7] text-white'
                        : 'glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'INFO', 'WARNING', 'CRITICAL'] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setIncSeverityFilter(sev)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                      incSeverityFilter === sev
                        ? 'bg-[#0071e7] text-white'
                        : 'glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            </div>

            {filteredIncidents.length === 0 ? (
              <p className="glass-inset-panel px-4 py-6 text-center text-xs text-[var(--fg-muted)]">
                No incidents match the selected filters.
              </p>
            ) : (
              filteredIncidents.map((inc) => (
                <div
                  key={inc.id}
                  className="flex flex-wrap items-center justify-between gap-2 glass-inset-panel px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[var(--fg)]">
                      [{inc.severity}] {inc.title}
                    </div>
                    <div className="text-[11px] text-[var(--fg-muted)]">
                      {inc.source} · {inc.status} · {new Date(inc.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {inc.status !== 'ACKNOWLEDGED' ? (
                      <button
                        type="button"
                        onClick={() => void handleIncidentStatus(inc.id, 'ACKNOWLEDGED')}
                        className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fg)]"
                      >
                        Acknowledge
                      </button>
                    ) : null}
                    {inc.status !== 'RESOLVED' ? (
                      <button
                        type="button"
                        onClick={() => void handleIncidentStatus(inc.id, 'RESOLVED')}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Resolve
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleIncidentStatus(inc.id, 'OPEN')}
                        className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
            <PaginationBar
              page={incPage}
              pageSize={ADMIN_MAX_PAGE_SIZE}
              totalCount={incTotal}
              onPageChange={setIncPage}
            />
          </section>
        </div>
      )}

      {activeTab === 'RECIPIENTS' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleAddRecipient(e)}
            className="pearl-card p-5 grid grid-cols-1 md:grid-cols-3 gap-3"
          >
            <input
              required
              value={recName}
              onChange={(e) => setRecName(e.target.value)}
              placeholder="Recipient name"
              className="glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            />
            <input
              required
              type="email"
              value={recEmail}
              onChange={(e) => setRecEmail(e.target.value)}
              placeholder="alerts@example.com"
              className="glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            />
            <button
              type="submit"
              className="btn-sovereign px-4 py-2 text-xs font-semibold text-white"
            >
              + Add Recipient
            </button>
          </form>

          <section className="pearl-card p-5 space-y-2">
            {recipients.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)] py-4">No alert recipients configured.</p>
            ) : (
              recipients.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 glass-inset-panel px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[var(--fg)]">{r.name}</div>
                    <div className="font-mono text-[11px] text-[var(--fg-muted)]">{r.email}</div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTestRecipient(r.id)}
                      className="rounded-lg bg-[var(--primary)] px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      Test Alert
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteRecipient(r.id)}
                      className="rounded-lg bg-rose-500/10 px-3 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {activeTab === 'ALERTS' && alertConfig && (
        <section className="pearl-card p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-[var(--fg)]">Alert Routing &amp; Thresholds</h2>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveAlertConfig()}
              className="btn-sovereign px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save Alert Config'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-[var(--fg-muted)]">Minimum Severity</span>
              <select
                value={alertConfig.minSeverity}
                onChange={(e) =>
                  setAlertConfig({
                    ...alertConfig,
                    minSeverity: e.target.value as 'INFO' | 'WARNING' | 'CRITICAL',
                  })
                }
                className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
              >
                <option value="INFO">INFO</option>
                <option value="WARNING">WARNING</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-semibold text-[var(--fg-muted)]">Cooldown (minutes)</span>
              <input
                type="number"
                min={1}
                max={1440}
                value={alertConfig.cooldownMinutes}
                onChange={(e) =>
                  setAlertConfig({
                    ...alertConfig,
                    cooldownMinutes: Math.max(1, Number(e.target.value) || 15),
                  })
                }
                className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="flex items-center gap-2 pt-5 font-medium text-[var(--fg)]">
              <input
                type="checkbox"
                checked={alertConfig.notifyOnResolve}
                onChange={(e) =>
                  setAlertConfig({ ...alertConfig, notifyOnResolve: e.target.checked })
                }
              />
              Notify recipients when resolved
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-2 glass-inset-panel px-3 py-2.5 text-xs text-[var(--fg)]"
              >
                <input
                  type="checkbox"
                  checked={alertConfig.categoriesJson[key] ?? true}
                  onChange={(e) =>
                    setAlertConfig({
                      ...alertConfig,
                      categoriesJson: {
                        ...alertConfig.categoriesJson,
                        [key]: e.target.checked,
                      },
                    })
                  }
                />
                {label}
              </label>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'DELIVERY_LOG' && (
        <section className="pearl-card p-5 space-y-3 overflow-x-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--fg)]">
              Alert Delivery Log ({filteredLogs.length})
            </h2>
            <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 text-xs">
              {(['ALL', 'SENT', 'FAILED'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setLogStatusFilter(s);
                    setLogPage(1);
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 font-semibold ${
                    logStatusFilter === s
                      ? 'bg-[var(--bg-surface)] text-[var(--ui-primary)] shadow-sm'
                      : 'text-[var(--fg-muted)]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <table className="glass-table w-full text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-[var(--fg-muted)]">
                <th className="py-2 pr-3">Channel</th>
                <th className="py-2 pr-3">Recipient</th>
                <th className="py-2 pr-3">Subject</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Time</th>
              </tr>
            </thead>
            <tbody>
              {logSlice.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[var(--fg-muted)]">
                    No delivery records yet.
                  </td>
                </tr>
              ) : (
                logSlice.map((l) => (
                  <tr key={l.id} className="border-b border-[var(--border)]/60">
                    <td className="py-2 pr-3 font-mono">{l.channel}</td>
                    <td className="py-2 pr-3 font-mono">{l.recipient}</td>
                    <td className="py-2 pr-3">{l.subject}</td>
                    <td
                      className={`py-2 pr-3 font-semibold ${
                        l.status === 'SENT' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {l.status}
                    </td>
                    <td className="py-2 text-right text-[var(--fg-muted)]">
                      {new Date(l.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <PaginationBar
            page={logPage}
            pageSize={ADMIN_MAX_PAGE_SIZE}
            totalCount={logs.length}
            onPageChange={setLogPage}
          />
        </section>
      )}
    </div>
  );
}
