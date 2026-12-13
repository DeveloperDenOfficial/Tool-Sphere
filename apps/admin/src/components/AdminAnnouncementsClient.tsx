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

const PREVIEW_STYLES: Record<AnnouncementRow['type'], string> = {
  INFO: 'bg-[#0071e7] text-white',
  SUCCESS: 'bg-emerald-600 text-white',
  WARNING: 'bg-amber-500 text-slate-950',
  URGENT: 'bg-rose-600 text-white',
};

export function AdminAnnouncementsClient() {
  const [items, setItems] = useState<AnnouncementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [unauth, setUnauth] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [type, setType] = useState<AnnouncementRow['type']>('INFO');
  const [targetAudience, setTargetAudience] = useState<'ALL' | 'GUESTS' | 'SIGNED_IN'>('ALL');
  const [expiresAt, setExpiresAt] = useState('');
  const [priority, setPriority] = useState(10);
  const [isDismissible, setIsDismissible] = useState(true);
  const [isActive, setIsActive] = useState(true);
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

  const resetForm = () => {
    setEditingId(null);
    setText('');
    setLinkUrl('');
    setLinkLabel('');
    setType('INFO');
    setTargetAudience('ALL');
    setExpiresAt('');
    setPriority(10);
    setIsDismissible(true);
    setIsActive(true);
  };

  const selectForEdit = (row: AnnouncementRow) => {
    setEditingId(row.id);
    setText(row.text);
    setLinkUrl(row.linkUrl ?? '');
    setLinkLabel(row.linkLabel ?? '');
    setType(row.type);
    setTargetAudience(
      row.targetAudience === 'GUESTS' || row.targetAudience === 'SIGNED_IN'
        ? row.targetAudience
        : 'ALL',
    );
    setExpiresAt(row.expiresAt ? new Date(row.expiresAt).toISOString().slice(0, 16) : '');
    setPriority(row.priority ?? 10);
    setIsDismissible(row.isDismissible ?? true);
    setIsActive(row.isActive ?? true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        text: text.trim(),
        linkUrl: linkUrl.trim() || null,
        linkLabel: linkLabel.trim() || null,
        type,
        priority: Number(priority) || 0,
        targetAudience,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        isDismissible,
        isActive,
      };
      if (editingId) {
        await adminFetch(`/admin/cms/announcements/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        pushAdminToast('success', 'Announcement updated.');
      } else {
        await adminFetch('/admin/cms/announcements', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            ...(payload.linkUrl ? { linkUrl: payload.linkUrl } : { linkUrl: undefined }),
            ...(payload.linkLabel ? { linkLabel: payload.linkLabel } : { linkLabel: undefined }),
          }),
        });
        pushAdminToast('success', 'Announcement published live.');
      }
      resetForm();
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save announcement.');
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
      pushAdminToast('success', `Announcement ${row.isActive ? 'paused' : 'activated'}.`);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update announcement.');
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
        Sign in with an authorized admin account to manage site announcements.
      </Notice>
    );
  }

  return (
    <div className="space-y-6">
      <div className="pearl-card p-5">
        <span className="px-2.5 py-0.5 rounded-full bg-[#0071e7]/12 text-[#0071e7] text-[10px] font-bold uppercase tracking-wider">
          CMS &amp; Appearance
        </span>
        <h1 className="text-xl font-semibold text-[var(--fg)] tracking-tight mt-1">
          Global Site Announcements
        </h1>
        <p className="text-xs text-[var(--fg-muted)] mt-0.5">
          Active announcements take priority on the top banner of the public website. Expired or audience-restricted banners are filtered automatically server-side.
        </p>
      </div>

      {/* Live Preview Strip */}
      <div className="pearl-card p-4 space-y-2">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
          Live Banner Preview
        </div>
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold flex flex-wrap items-center justify-center gap-2 relative ${PREVIEW_STYLES[type]}`}
        >
          <span>{text.trim() || 'Your announcement banner message will appear here…'}</span>
          {linkLabel.trim() ? (
            <span className="underline underline-offset-2 font-bold">{linkLabel.trim()}</span>
          ) : null}
          {isDismissible ? (
            <span className="absolute right-3 opacity-80" aria-hidden="true">✕</span>
          ) : null}
        </div>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="pearl-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[var(--fg)]">
            {editingId ? 'Edit Announcement Banner' : 'New Announcement Banner'}
          </h2>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            >
              Cancel Edit
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block space-y-1 text-xs sm:col-span-2">
            <span className="font-semibold text-[var(--fg-muted)]">Banner Message Text</span>
            <input
              type="text"
              required
              maxLength={300}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="e.g. New Batch PDF tools are live!"
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">Banner Type</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as AnnouncementRow['type'])}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            >
              <option value="INFO">INFO (Blue)</option>
              <option value="SUCCESS">SUCCESS (Emerald)</option>
              <option value="WARNING">WARNING (Amber)</option>
              <option value="URGENT">URGENT (Red)</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">Action Link Label (optional)</span>
            <input
              type="text"
              maxLength={64}
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder="Explore →"
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">Action Link URL (optional)</span>
            <input
              type="text"
              maxLength={255}
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="/tools"
              className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)]"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">Priority (0–100)</span>
            <input
              type="number"
              min={0}
              max={100}
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">Target Audience</span>
            <select
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value as 'ALL' | 'GUESTS' | 'SIGNED_IN')}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            >
              <option value="ALL">All Visitors</option>
              <option value="GUESTS">Guests Only</option>
              <option value="SIGNED_IN">Signed-In Users Only</option>
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">Expires At (optional)</span>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-5 text-xs text-[var(--fg)]">
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={isDismissible}
                onChange={(e) => setIsDismissible(e.target.checked)}
                className="accent-[#0071e7]"
              />
              <span>Allow visitors to dismiss</span>
            </label>
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-[#0071e7]"
              />
              <span>Active immediately</span>
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="btn-sovereign px-5 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            {busy ? 'Saving...' : editingId ? 'Update Announcement' : 'Publish Announcement'}
          </button>
        </div>
      </form>

      <div className="pearl-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="glass-table w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                <th className="px-4 py-3">Message &amp; Link</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Audience</th>
                <th className="px-3 py-3">Schedule</th>
                <th className="px-3 py-3">Priority</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center font-mono text-[var(--fg-muted)]">
                    Loading announcements...
                  </td>
                </tr>
              ) : pager.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[var(--fg-muted)]">
                    No announcements created yet.
                  </td>
                </tr>
              ) : (
                pager.pageItems.map((row) => {
                  const expired = row.expiresAt ? new Date(row.expiresAt).getTime() < Date.now() : false;
                  return (
                    <tr key={row.id} className="hover:bg-[#0071e7]/5 transition-colors">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--fg)]">{row.text}</div>
                        {row.linkUrl ? (
                          <div className="font-mono text-[10px] text-[#0071e7] mt-0.5">
                            {row.linkLabel ? `${row.linkLabel} → ` : ''}
                            {row.linkUrl}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={row.type === 'URGENT' || row.type === 'WARNING' ? 'signal' : 'teal'}>
                          {row.type}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 font-mono text-[10px] text-[var(--fg-muted)]">
                        {row.targetAudience}
                      </td>
                      <td className="px-3 py-3 font-mono text-[10px] text-[var(--fg-muted)]">
                        {row.expiresAt ? (
                          <span className={expired ? 'text-rose-500 font-bold' : ''}>
                            {expired ? 'EXPIRED ' : 'Until '}
                            {new Date(row.expiresAt).toLocaleDateString()}
                          </span>
                        ) : (
                          'No expiry'
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono">{row.priority}</td>
                      <td className="px-3 py-3">
                        <Badge tone={row.isActive && !expired ? 'teal' : 'neutral'}>
                          {expired ? 'EXPIRED' : row.isActive ? 'LIVE' : 'PAUSED'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => selectForEdit(row)}
                          className="rounded-full bg-[#0071e7]/12 px-3 py-1 text-[11px] font-semibold text-[#0071e7] hover:bg-[#0071e7]/20 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleActive(row)}
                          className="rounded-full glass-inset-panel px-3 py-1 text-[11px] font-semibold text-[var(--fg)] cursor-pointer"
                        >
                          {row.isActive ? 'Pause' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(row)}
                          className="rounded-full bg-rose-500/12 px-3 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          page={pager.page}
          pageSize={pager.pageSize}
          totalCount={pager.totalCount}
          loading={loading}
          onPageChange={pager.setPage}
        />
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
              if (editingId === deleteTarget.id) resetForm();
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
