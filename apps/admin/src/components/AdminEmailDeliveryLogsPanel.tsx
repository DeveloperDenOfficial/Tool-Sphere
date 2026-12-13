'use client';

import { ADMIN_MAX_PAGE_SIZE, PaginationBar } from '@toolsphere/ui';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface EmailLogRow {
  id: string;
  provider: string;
  toEmail: string;
  subject: string;
  status: string;
  messageId: string | null;
  error: string | null;
  createdAt: string;
}

export function AdminEmailDeliveryLogsPanel() {
  const [logs, setLogs] = useState<EmailLogRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SENT' | 'FAILED'>('ALL');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    try {
      const res = await adminFetch<{ logs: EmailLogRow[] }>('/admin/email/delivery-logs?limit=100');
      setLogs(res.logs ?? []);
    } catch (e) {
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load email delivery logs');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = logs.filter((l) =>
    statusFilter === 'ALL' ? true : l.status.toUpperCase() === statusFilter,
  );
  const slice = filtered.slice((page - 1) * ADMIN_MAX_PAGE_SIZE, page * ADMIN_MAX_PAGE_SIZE);

  return (
    <section className="pearl-card p-5 space-y-3 overflow-x-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[var(--fg)]">Email Delivery Log ({filtered.length})</h2>
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'SENT', 'FAILED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setPage(1);
                setStatusFilter(st);
              }}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#0071e7] text-white'
                  : 'glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              {st}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-full glass-inset-panel px-3 py-1 text-[11px] font-semibold text-[var(--fg)] cursor-pointer"
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      <table className="glass-table w-full text-xs">
        <thead>
          <tr className="border-b border-[var(--border)] text-left text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
            <th className="py-2.5 pr-3">Provider</th>
            <th className="py-2.5 pr-3">Recipient</th>
            <th className="py-2.5 pr-3">Subject &amp; Detail</th>
            <th className="py-2.5 pr-3">Status</th>
            <th className="py-2.5 text-right">Time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {slice.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-6 text-center text-[var(--fg-muted)]">
                No email deliveries match this filter.
              </td>
            </tr>
          ) : (
            slice.map((row) => (
              <tr key={row.id} className="hover:bg-[#0071e7]/5">
                <td className="py-2.5 pr-3 font-mono text-[var(--fg)]">{row.provider}</td>
                <td className="py-2.5 pr-3 font-mono text-[var(--fg)]">{row.toEmail}</td>
                <td className="py-2.5 pr-3">
                  <div className="font-semibold text-[var(--fg)]">{row.subject}</div>
                  {row.error ? (
                    <div className="text-[10px] font-mono text-rose-500 mt-0.5">{row.error}</div>
                  ) : row.messageId ? (
                    <div className="text-[10px] font-mono text-[var(--fg-muted)] mt-0.5">id: {row.messageId}</div>
                  ) : null}
                </td>
                <td className="py-2.5 pr-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      row.status === 'SENT'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {row.status}
                  </span>
                </td>
                <td className="py-2.5 text-right text-[var(--fg-muted)] font-mono text-[11px] whitespace-nowrap">
                  {new Date(row.createdAt).toLocaleString()}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <PaginationBar
        page={page}
        pageSize={ADMIN_MAX_PAGE_SIZE}
        totalCount={filtered.length}
        onPageChange={setPage}
      />
    </section>
  );
}
