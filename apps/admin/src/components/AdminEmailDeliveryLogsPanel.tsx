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

  const slice = logs.slice((page - 1) * ADMIN_MAX_PAGE_SIZE, page * ADMIN_MAX_PAGE_SIZE);

  return (
    <section className="rounded-2xl border border-hairline bg-surface p-5 space-y-3 overflow-x-auto">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-ink-primary">Email Delivery Log ({logs.length})</h2>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg border border-hairline bg-inset px-3 py-1 text-xs font-semibold text-ink-primary"
        >
          Refresh
        </button>
      </div>
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-hairline text-left text-ink-muted">
            <th className="py-2 pr-3">Provider</th>
            <th className="py-2 pr-3">Recipient</th>
            <th className="py-2 pr-3">Subject</th>
            <th className="py-2 pr-3">Status</th>
            <th className="py-2 text-right">Time</th>
          </tr>
        </thead>
        <tbody>
          {slice.length === 0 ? (
            <tr>
              <td colSpan={5} className="py-6 text-center text-ink-muted">
                No email deliveries logged yet.
              </td>
            </tr>
          ) : (
            slice.map((row) => (
              <tr key={row.id} className="border-b border-hairline/60">
                <td className="py-2 pr-3 font-mono">{row.provider}</td>
                <td className="py-2 pr-3 font-mono">{row.toEmail}</td>
                <td className="py-2 pr-3">{row.subject}</td>
                <td className={`py-2 pr-3 font-semibold ${row.status === 'SENT' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
                  {row.status}
                </td>
                <td className="py-2 text-right text-ink-muted">
                  {new Date(row.createdAt).toLocaleString()}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <PaginationBar page={page} pageSize={ADMIN_MAX_PAGE_SIZE} totalCount={logs.length} onPageChange={setPage} />
    </section>
  );
}
