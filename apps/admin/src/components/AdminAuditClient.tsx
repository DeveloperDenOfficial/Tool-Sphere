'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';

interface AuditLogRow {
  readonly id: string;
  readonly actorId: string | null;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string | null;
  readonly ipAddress: string | null;
  readonly metadataJson?: unknown;
  readonly createdAt: string;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

export function AdminAuditClient() {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [selectedLog, setSelectedLog] = useState<AuditLogRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);

  const exportCsv = () => {
    const headers = ['id', 'createdAt', 'actorId', 'action', 'entityType', 'entityId', 'ipAddress'];
    const lines = [
      headers.join(','),
      ...logs.map((row) =>
        [row.id, row.createdAt, row.actorId, row.action, row.entityType, row.entityId, row.ipAddress]
          .map(escapeCsvCell)
          .join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `toolsphere-audit-logs-p${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadLogs = useCallback(async (targetPage: number, filter: string) => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        pageSize: String(ADMIN_MAX_PAGE_SIZE),
        ...(filter.trim() ? { action: filter.trim() } : {}),
      });
      const data = await adminFetch<{ logs?: AuditLogRow[]; total?: number }>(`/audit/logs?${qs.toString()}`);
      setLogs(data.logs ?? []);
      setTotalCount(data.total ?? (data.logs?.length ?? 0));
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401 || status === 403) {
        setUnauth(true);
        setLogs([]);
        setTotalCount(0);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to reach API.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs(page, actionFilter);
  }, [loadLogs, page, actionFilter]);

  if (unauth) {
    return (
      <Notice
        tone="info"
        title="Sign in required"
        action={
          <Link href="/login">
            <Button size="sm" variant="primary">Go to Admin Login →</Button>
          </Link>
        }
      >
        Sign in with an active admin session to view immutable audit logs.
      </Notice>
    );
  }

  return (
    <div className="space-y-5">
      <div className="pearl-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#0071e7]/12 text-[#0071e7] text-[10px] font-bold uppercase tracking-wider">
            Security &amp; Compliance
          </span>
          <h1 className="text-xl font-semibold text-[var(--fg)] tracking-tight mt-1">
            Immutable Audit Logs
          </h1>
          <p className="text-xs text-[var(--fg-muted)] mt-0.5">
            Inspect every administrative action, configuration change, and security event.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="search"
            value={actionFilter}
            onChange={(e) => {
              setPage(1);
              setActionFilter(e.target.value);
            }}
            placeholder="Filter action (e.g. admin.login)..."
            className="h-9 w-60 rounded-full glass-inset-panel px-3.5 text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
          />
          <button
            type="button"
            onClick={exportCsv}
            disabled={logs.length === 0}
            className="rounded-full glass-inset-panel px-4 py-1.5 text-xs font-semibold text-[var(--fg)] disabled:opacity-40 cursor-pointer"
          >
            ↓ Export CSV
          </button>
          <button
            type="button"
            onClick={() => void loadLogs(page, actionFilter)}
            disabled={loading}
            className="btn-sovereign px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Refreshing...' : '↻ Refresh'}
          </button>
        </div>
      </div>

      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      <div className="pearl-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="glass-table w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center font-mono text-[var(--fg-muted)]">
                    Loading audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-[var(--fg-muted)]">
                    No audit events recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedLog(row)}
                    className="cursor-pointer transition-colors hover:bg-[#0071e7]/5"
                  >
                    <td className="px-4 py-3 font-mono text-[11px] text-[var(--fg-muted)] whitespace-nowrap">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={row.action.includes('failed') || row.action.includes('reset') ? 'signal' : 'teal'}>
                        {row.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[var(--fg)]">
                      {row.entityType}
                      {row.entityId ? `:${row.entityId.slice(0, 8)}` : ''}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[var(--fg-muted)]">
                      {row.ipAddress ?? '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={page}
          pageSize={ADMIN_MAX_PAGE_SIZE}
          totalCount={totalCount}
          loading={loading}
          onPageChange={setPage}
        />
      </div>

      {selectedLog ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Audit Event Inspector"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedLog(null);
          }}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-xl pearl-card p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--fg)]">Audit Event Inspector</h2>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-full glass-inset-panel px-3 py-1 text-xs font-semibold text-[var(--fg)] cursor-pointer"
              >
                Close
              </button>
            </div>
            <pre className="max-h-96 overflow-auto rounded-xl glass-inset-panel p-4 font-mono text-[11px] text-[var(--fg)]">
              {JSON.stringify(selectedLog, null, 2)}
            </pre>
          </div>
        </div>
      ) : null}
    </div>
  );
}
