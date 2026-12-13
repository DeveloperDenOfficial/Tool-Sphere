'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? '/api/v1'
    : 'http://localhost:4000/api/v1');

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
      const res = await fetch(`${API_URL}/audit/logs?${qs.toString()}`, { credentials: 'include' });
      if (res.status === 401 || res.status === 403) {
        setUnauth(true);
        setLogs([]);
        setTotalCount(0);
        return;
      }
      if (!res.ok) {
        throw new Error(`Failed to load audit logs (${res.status})`);
      }
      const data = (await res.json()) as { logs?: AuditLogRow[]; total?: number };
      setLogs(data.logs ?? []);
      setTotalCount(data.total ?? (data.logs?.length ?? 0));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach API.');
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
          <Link href="/login" className="text-xs font-semibold text-signal-text hover:underline">
            Go to Admin Login →
          </Link>
        }
      >
        Sign in with an active admin session to view immutable audit logs.
      </Notice>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          type="search"
          value={actionFilter}
          onChange={(e) => {
            setPage(1);
            setActionFilter(e.target.value);
          }}
          placeholder="Filter by action (e.g. admin.login, tool.updated)..."
          className="w-full max-w-xs rounded-md border border-hairline bg-inset px-3 py-1.5 text-sm text-ink-primary outline-none focus:border-signal"
        />
        <div className="flex gap-2">
          <Button size="sm" onClick={exportCsv} disabled={logs.length === 0}>
            Export CSV
          </Button>
          <Button size="sm" onClick={() => void loadLogs(page, actionFilter)} disabled={loading}>
            {loading ? 'Refreshing...' : 'Refresh Logs'}
          </Button>
        </div>
      </div>

      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-2.5">Timestamp</th>
              <th className="px-4 py-2.5">Action</th>
              <th className="px-4 py-2.5">Entity</th>
              <th className="px-4 py-2.5">IP</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center font-mono text-xs text-ink-muted">
                  Loading audit logs...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-xs text-ink-muted">
                  No audit events recorded yet.
                </td>
              </tr>
            ) : (
              logs.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => setSelectedLog(row)}
                  className="cursor-pointer border-b border-hairline transition-colors last:border-none hover:bg-inset"
                >
                  <td className="px-4 py-2.5 font-mono text-xs text-ink-muted">
                    {new Date(row.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge tone={row.action.includes('failed') ? 'signal' : 'teal'}>{row.action}</Badge>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs">
                    {row.entityType}
                    {row.entityId ? `:${row.entityId.slice(0, 8)}` : ''}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs text-ink-muted">{row.ipAddress ?? '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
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
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-xl rounded-2xl border border-hairline bg-surface p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-ink-primary">Audit Event Inspector</h2>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg border border-hairline bg-inset px-2.5 py-1 text-xs font-semibold text-ink-primary"
              >
                Close
              </button>
            </div>
            <pre className="max-h-96 overflow-auto rounded-xl border border-hairline bg-inset p-3.5 font-mono text-[11px] text-ink-primary">
              {JSON.stringify(selectedLog, null, 2)}
            </pre>
          </div>
        </div>
      ) : null}
    </div>
  );
}
