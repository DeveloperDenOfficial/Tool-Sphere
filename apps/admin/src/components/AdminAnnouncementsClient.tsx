'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar, usePagination } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminConfirmModal } from './AdminConfirmModal';
import { pushAdminToast } from './AdminToastHost';

interface AnnouncementRow {
  readonly id: string;
  readonly text: string;
  readonly linkUrl: string | null;
  readonly linkLabel: string | null;
  readonly type: 'INFO' | 'SUCCESS' | 'WARNING' | 'URGENT';
  readonly priority: number;
  readonly targetAudience: string;
  readonly isDismissible: boolean;
  readonly isActive: boolean;
  readonly expiresAt: string | null;
  readonly createdAt: string;
}

export function AdminAnnouncementsClient() {
  const [items, setItems] = useState<AnnouncementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [unauth, setUnauth] = useState(false);
  const [text, setText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [type, setType] = useState<AnnouncementRow['type']>('INFO');
  const [targetAudience, setTargetAudience] = useState<'ALL' | 'GUESTS' | 'SIGNED_IN'>('ALL');
  const [expiresAt, setExpiresAt] = useState('');
  const [priority, setPriority] = useState(10);
  const [isDismissible, setIsDismissible] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<AnnouncementRow | null>(null);
  const pager = usePagination(items, ADMIN_MAX_PAGE_SIZE);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ announcements: AnnouncementRow[] }>('/admin/cms/announcements');
      setItems(res.announcements);
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        pushAdminToast('error', err instanceof Error ? err.message : 'Failed to load announcements.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await adminFetch('/admin/cms/announcements', {
        method: 'POST',
        body: JSON.stringify({
          text: text.trim(),
          ...(linkUrl.trim() ? { linkUrl: linkUrl.trim() } : {}),
          ...(linkLabel.trim() ? { linkLabel: linkLabel.trim() } : {}),
          type,
          priority: Number(priority),
          targetAudience,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
          isDismissible,
          isActive: true,
        }),
      });
      setText('');
      setLinkUrl('');
      setLinkLabel('');
      setExpiresAt('');
      pushAdminToast('success', 'Announcement published live.');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to create announcement.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(row: AnnouncementRow) {
    try {
      await adminFetch(`/admin/cms/announcements/${row.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !row.isActive }),
      });
      pushAdminToast('success', `Announcement ${row.isActive ? 'disabled' : 'enabled'}.`);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update announcement.');
    }
  }

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with an authorized admin account to manage site announcements.
      </Notice>
    );
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreate} className="space-y-3 rounded-2xl border border-hairline bg-surface p-5">
        <h2 className="font-display text-base font-bold text-ink-primary">New Announcement Banner</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-xs sm:col-span-2">
            <span className="font-semibold text-ink-muted">Banner Message</span>
            <input type="text" required value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. New Batch PDF tools are live!" className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm" />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Link URL (optional)</span>
            <input type="text" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="/tools" className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs" />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Link Label (optional)</span>
            <input type="text" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="Explore →" className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-xs" />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Type</span>
            <select value={type} onChange={(e) => setType(e.target.value as AnnouncementRow['type'])} className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-xs">
              <option value="INFO">INFO</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="WARNING">WARNING</option>
              <option value="URGENT">URGENT</option>
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Priority (0–100)</span>
            <input type="number" min={0} max={100} value={priority} onChange={(e) => setPriority(Number(e.target.value))} className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs" />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Target Audience</span>
            <select value={targetAudience} onChange={(e) => setTargetAudience(e.target.value as 'ALL' | 'GUESTS' | 'SIGNED_IN')} className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-xs">
              <option value="ALL">All Visitors</option>
              <option value="GUESTS">Guests Only</option>
              <option value="SIGNED_IN">Signed-In Users Only</option>
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Expires At (optional)</span>
            <input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs" />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={isDismissible} onChange={(e) => setIsDismissible(e.target.checked)} />
            <span>Allow visitors to dismiss</span>
          </label>
          <Button size="sm" variant="primary" type="submit" disabled={busy}>
            {busy ? 'Publishing...' : 'Publish Announcement'}
          </Button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-hairline bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-2.5">Message</th>
              <th className="px-4 py-2.5">Type</th>
              <th className="px-4 py-2.5">Priority</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center font-mono text-xs text-ink-muted">Loading...</td></tr>
            ) : pager.pageItems.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-xs text-ink-muted">No announcements created yet.</td></tr>
            ) : (
              pager.pageItems.map((row) => (
                <tr key={row.id} className="border-b border-hairline last:border-none">
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink-primary">{row.text}</div>
                    {row.linkUrl ? <div className="font-mono text-[11px] text-ink-muted">{row.linkUrl}</div> : null}
                  </td>
                  <td className="px-4 py-3"><Badge tone={row.type === 'URGENT' || row.type === 'WARNING' ? 'signal' : 'teal'}>{row.type}</Badge></td>
                  <td className="px-4 py-3 font-mono text-xs">{row.priority}</td>
                  <td className="px-4 py-3"><Badge tone={row.isActive ? 'teal' : 'neutral'}>{row.isActive ? 'LIVE' : 'OFF'}</Badge></td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => void toggleActive(row)}>{row.isActive ? 'Disable' : 'Enable'}</Button>
                      <Button size="sm" onClick={() => setDeleteTarget(row)}>Delete</Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <PaginationBar page={pager.page} pageSize={pager.pageSize} totalCount={pager.totalCount} loading={loading} onPageChange={pager.setPage} />
      </div>

      <AdminConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete announcement?"
        description="This removes the banner permanently from the database and public site."
        confirmLabel="Delete"
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          setBusy(true);
          void adminFetch(`/admin/cms/announcements/${deleteTarget.id}`, { method: 'DELETE' })
            .then(() => {
              pushAdminToast('success', 'Announcement deleted.');
              return load();
            })
            .catch((err) => pushAdminToast('error', err instanceof Error ? err.message : 'Delete failed.'))
            .finally(() => {
              setBusy(false);
              setDeleteTarget(null);
            });
        }}
      />
    </div>
  );
}
