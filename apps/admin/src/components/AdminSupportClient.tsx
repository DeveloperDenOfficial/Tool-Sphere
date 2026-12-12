'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar, usePagination } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';

interface TicketRow {
  readonly id: string;
  readonly email: string;
  readonly subject: string;
  readonly message: string;
  readonly status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  readonly createdAt: string;
}

export function AdminSupportClient() {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);
  const pagination = usePagination(tickets, ADMIN_MAX_PAGE_SIZE);

  const load = useCallback(async (status: string) => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const qs = status !== 'ALL' ? `?status=${status}` : '';
      const data = await adminFetch<{ tickets: TicketRow[] }>(`/admin/tickets${qs}`);
      setTickets(data.tickets);
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load tickets.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  async function updateStatus(id: string, status: TicketRow['status']) {
    await adminFetch(`/admin/tickets/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    await load(filter);
  }

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with an admin account to manage support tickets.
      </Notice>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((st) => (
          <Button key={st} size="sm" variant={filter === st ? 'primary' : 'secondary'} onClick={() => setFilter(st)}>
            {st}
          </Button>
        ))}
      </div>
      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}
      <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-2.5">Ticket</th>
              <th className="px-4 py-2.5">User Email</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Update</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="px-4 py-6 text-center font-mono text-xs text-ink-muted">Loading tickets...</td></tr>
            ) : tickets.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-xs text-ink-muted">No support tickets found.</td></tr>
            ) : (
              pagination.pageItems.map((t) => (
                <tr key={t.id} className="border-b border-hairline last:border-none">
                  <td className="px-4 py-3">
                    <div className="font-semibold">{t.subject}</div>
                    <div className="line-clamp-1 text-xs text-ink-muted">{t.message}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{t.email}</td>
                  <td className="px-4 py-3"><Badge tone={t.status === 'OPEN' ? 'signal' : 'teal'}>{t.status}</Badge></td>
                  <td className="px-4 py-3">
                    <select
                      value={t.status}
                      onChange={(e) => void updateStatus(t.id, e.target.value as TicketRow['status'])}
                      className="rounded border border-hairline bg-inset px-2 py-1 font-mono text-xs"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <PaginationBar
          page={pagination.page}
          pageSize={pagination.pageSize}
          totalCount={pagination.totalCount}
          loading={loading}
          onPageChange={pagination.setPage}
        />
      </div>
    </div>
  );
}
