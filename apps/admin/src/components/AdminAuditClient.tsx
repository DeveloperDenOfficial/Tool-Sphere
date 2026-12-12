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
  readonly createdAt: string;
}

export function AdminAuditClient() {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);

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
        <Button size="sm" onClick={() => void loadLogs(page, actionFilter)} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh Logs'}
        </Button>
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
                <tr key={row.id} className="border-b border-hairline last:border-none">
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
    </div>
  );
}
