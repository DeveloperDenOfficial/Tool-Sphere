'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar, usePagination } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface SupportMessageRow {
  readonly id: string;
  readonly senderRole: string;
  readonly body: string;
  readonly createdAt: string;
}

interface TicketRow {
  readonly id: string;
  readonly email: string;
  readonly subject: string;
  readonly message: string;
  readonly status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  readonly createdAt: string;
  readonly messages?: readonly SupportMessageRow[];
}

export function AdminSupportClient() {
  const [tickets, setTickets] = useState<TicketRow[]>([]);
  const [filter, setFilter] = useState('ALL');
  const [selected, setSelected] = useState<TicketRow | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);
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

  async function openTicketThread(t: TicketRow) {
    setSelected(t);
    try {
      const full = await adminFetch<TicketRow>(`/admin/tickets/${t.id}`);
      setSelected(full);
    } catch {
      // Keep summary view if thread fetch fails
    }
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setReplyBusy(true);
    try {
      await adminFetch(`/admin/tickets/${selected.id}/reply`, {
        method: 'POST',
        body: JSON.stringify({ body: replyText.trim() }),
      });
      setReplyText('');
      pushAdminToast('success', 'Reply sent to ticket thread.');
      await openTicketThread(selected);
      await load(filter);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setReplyBusy(false);
    }
  }

  async function updateStatus(id: string, status: TicketRow['status']) {
    try {
      await adminFetch(`/admin/tickets/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      pushAdminToast('success', `Ticket updated to ${status}.`);
      setSelected((prev) => (prev && prev.id === id ? { ...prev, status } : prev));
      await load(filter);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update ticket.');
    }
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
              <th className="px-4 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={4} className="px-4 py-6 text-center font-mono text-xs text-ink-muted">Loading tickets...</td></tr>
            ) : tickets.length === 0 ? (
              <tr><td colSpan={4} className="px-4 py-6 text-center text-xs text-ink-muted">No support tickets found.</td></tr>
            ) : (
              pagination.pageItems.map((t) => (
                <tr key={t.id} className="border-b border-hairline last:border-none hover:bg-inset">
                  <td className="px-4 py-3">
                    <div className="font-semibold">{t.subject}</div>
                    <div className="line-clamp-1 text-xs text-ink-muted">{t.message}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{t.email}</td>
                  <td className="px-4 py-3"><Badge tone={t.status === 'OPEN' ? 'signal' : 'teal'}>{t.status}</Badge></td>
                  <td className="flex flex-wrap items-center gap-2 px-4 py-3">
                    <Button size="sm" variant="secondary" onClick={() => void openTicketThread(t)}>
                      Thread
                    </Button>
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

      {/* Ticket Detail Slide-Over Drawer */}
      {selected ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ticket details"
          className="fixed inset-0 z-[110] flex justify-end bg-black/50 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className="flex h-full w-full max-w-lg flex-col border-l border-hairline bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-hairline pb-4">
              <div>
                <Badge tone={selected.status === 'OPEN' ? 'signal' : 'teal'}>{selected.status}</Badge>
                <h2 className="mt-2 font-display text-lg font-bold text-ink-primary">{selected.subject}</h2>
                <div className="mt-1 font-mono text-xs text-ink-muted">
                  {selected.email} · {new Date(selected.createdAt).toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close drawer"
                onClick={() => setSelected(null)}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-ink-muted hover:bg-inset"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto py-4 text-sm">
              <div className="rounded-xl border border-hairline bg-inset p-3 whitespace-pre-wrap text-ink-primary">
                <div className="mb-1 font-mono text-[10px] uppercase text-ink-muted">Initial Message · {selected.email}</div>
                {selected.message}
              </div>
              {(selected.messages ?? []).map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl border p-3 text-xs whitespace-pre-wrap ${
                    m.senderRole === 'ADMIN'
                      ? 'ml-4 border-[#0071e7]/30 bg-[#0071e7]/5 text-ink-primary'
                      : 'mr-4 border-hairline bg-inset text-ink-primary'
                  }`}
                >
                  <div className="mb-1 font-mono text-[10px] uppercase text-ink-muted">
                    {m.senderRole} · {new Date(m.createdAt).toLocaleString()}
                  </div>
                  {m.body}
                </div>
              ))}
            </div>

            <form onSubmit={sendReply} className="space-y-2 border-t border-hairline pt-3">
              <textarea
                rows={2}
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a reply to the user..."
                className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-xs outline-none focus:border-[#0071e7]"
              />
              <Button size="sm" variant="primary" type="submit" disabled={replyBusy}>
                {replyBusy ? 'Sending...' : 'Send Reply'}
              </Button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
              <span className="text-xs font-semibold text-ink-muted">Update Status:</span>
              <div className="flex flex-wrap gap-2">
                {(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const).map((st) => (
                  <Button
                    key={st}
                    size="sm"
                    variant={selected.status === st ? 'primary' : 'secondary'}
                    onClick={() => void updateStatus(selected.id, st)}
                  >
                    {st}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
