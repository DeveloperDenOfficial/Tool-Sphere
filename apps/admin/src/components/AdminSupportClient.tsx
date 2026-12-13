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
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<TicketRow | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);

  const filteredTickets = tickets.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.subject.toLowerCase().includes(q) ||
      t.email.toLowerCase().includes(q) ||
      t.message.toLowerCase().includes(q)
    );
  });
  const pagination = usePagination(filteredTickets, ADMIN_MAX_PAGE_SIZE);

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
      <Notice
        tone="info"
        title="Sign in required"
        action={
          <Link href="/login">
            <Button size="sm" variant="primary">Sign In</Button>
          </Link>
        }
      >
        Sign in with an admin account to manage support tickets.
      </Notice>
    );
  }

  return (
    <div className="space-y-5">
      <div className="pearl-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#0071e7]/12 text-[#0071e7] text-[10px] font-bold uppercase tracking-wider">
            Customer Support Desk
          </span>
          <h1 className="text-xl font-semibold text-[var(--fg)] tracking-tight mt-1">
            Support Ticket Inbox
          </h1>
          <p className="text-xs text-[var(--fg-muted)] mt-0.5">
            Triage, search, reply in threaded conversations, and resolve customer inquiries.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load(filter)}
          className="rounded-full glass-inset-panel px-4 py-1.5 text-xs font-semibold text-[var(--fg)] cursor-pointer"
        >
          ↻ Refresh Queue
        </button>
      </div>

      <div className="pearl-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                filter === st
                  ? 'bg-[#0071e7] text-white'
                  : 'glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search subject, email, message..."
          className="h-8 w-60 rounded-full glass-inset-panel px-3 text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
        />
      </div>

      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      <div className="pearl-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="glass-table w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                <th className="px-4 py-3">Ticket</th>
                <th className="px-4 py-3">User Email</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center font-mono text-[var(--fg-muted)]">
                    Loading tickets...
                  </td>
                </tr>
              ) : filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-[var(--fg-muted)]">
                    No support tickets found.
                  </td>
                </tr>
              ) : (
                pagination.pageItems.map((t) => (
                  <tr key={t.id} className="hover:bg-[#0071e7]/5 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[var(--fg)]">{t.subject}</div>
                      <div className="line-clamp-1 text-[11px] text-[var(--fg-muted)]">{t.message}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[var(--fg-muted)]">{t.email}</td>
                    <td className="px-4 py-3">
                      <Badge tone={t.status === 'OPEN' ? 'signal' : 'teal'}>{t.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => void openTicketThread(t)}
                        className="rounded-full bg-[#0071e7] px-3 py-1 text-[11px] font-semibold text-white hover:opacity-90 cursor-pointer"
                      >
                        Open Thread
                      </button>
                      <select
                        value={t.status}
                        onChange={(e) => void updateStatus(t.id, e.target.value as TicketRow['status'])}
                        className="rounded-lg glass-inset-panel px-2 py-1 font-mono text-[11px] text-[var(--fg)]"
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
        </div>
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
          className="fixed inset-0 z-[110] flex justify-end bg-slate-950/60 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className="flex h-full w-full max-w-lg flex-col pearl-card rounded-none rounded-l-2xl p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
              <div>
                <Badge tone={selected.status === 'OPEN' ? 'signal' : 'teal'}>{selected.status}</Badge>
                <h2 className="mt-2 text-lg font-bold text-[var(--fg)]">{selected.subject}</h2>
                <div className="mt-1 font-mono text-[11px] text-[var(--fg-muted)]">
                  {selected.email} · {new Date(selected.createdAt).toLocaleString()}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close drawer"
                onClick={() => setSelected(null)}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-full glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto py-4 text-xs">
              <div className="glass-inset-panel p-3.5 whitespace-pre-wrap text-[var(--fg)]">
                <div className="mb-1 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                  Initial Message · {selected.email}
                </div>
                {selected.message}
              </div>
              {(selected.messages ?? []).map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl p-3.5 text-xs whitespace-pre-wrap ${
                    m.senderRole === 'ADMIN'
                      ? 'ml-4 border border-[#0071e7]/30 bg-[#0071e7]/10 text-[var(--fg)]'
                      : 'mr-4 glass-inset-panel text-[var(--fg)]'
                  }`}
                >
                  <div className="mb-1 font-mono text-[10px] uppercase text-[var(--fg-muted)]">
                    {m.senderRole} · {new Date(m.createdAt).toLocaleString()}
                  </div>
                  {m.body}
                </div>
              ))}
            </div>

            <form onSubmit={(e) => void sendReply(e)} className="space-y-2 border-t border-[var(--border)] pt-3">
              <textarea
                rows={3}
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a reply to the user..."
                className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
              />
              <button
                type="submit"
                disabled={replyBusy}
                className="btn-sovereign px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
              >
                {replyBusy ? 'Sending...' : 'Send Reply'}
              </button>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-4 mt-3">
              <span className="text-[11px] font-semibold text-[var(--fg-muted)]">Status:</span>
              <div className="flex flex-wrap gap-1.5">
                {(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => void updateStatus(selected.id, st)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                      selected.status === st
                        ? 'bg-[#0071e7] text-white'
                        : 'glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
