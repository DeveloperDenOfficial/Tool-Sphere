'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminConfirmModal } from '../AdminConfirmModal';
import { AdminHubTabs, SEO_HUB_TABS } from '../AdminHubTabs';
import { pushAdminToast } from '../AdminToastHost';

interface RevisionRow {
  id: string;
  revisionType: string;
  isLastKnownGood: boolean;
  note: string | null;
  createdAt: string;
}

export function SeoSettingsClient() {
  const [paused, setPaused] = useState(false);
  const [lkgAt, setLkgAt] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<RevisionRow[]>([]);
  const [showRestore, setShowRestore] = useState(false);

  const load = useCallback(async () => {
    const [status, revs] = await Promise.all([
      adminFetch<{ paused: boolean; lastKnownGoodAt: string | null }>('/admin/seo/status'),
      adminFetch<RevisionRow[]>('/admin/seo/revisions'),
    ]);
    setPaused(status.paused);
    setLkgAt(status.lastKnownGoodAt);
    setRevisions(revs);
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load SEO settings'),
    );
  }, [load]);

  const handleTogglePause = async () => {
    try {
      const res = await adminFetch<{ paused: boolean }>('/admin/seo/publishing-pause', {
        method: 'PUT',
        body: JSON.stringify({ paused: !paused }),
      });
      setPaused(res.paused);
      pushAdminToast('success', res.paused ? 'SEO publishing paused' : 'SEO publishing resumed');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleRestoreLkg = async () => {
    try {
      await adminFetch('/admin/seo/restore-lkg', { method: 'POST', body: JSON.stringify({}) });
      setShowRestore(false);
      pushAdminToast('success', 'Restored Last Known Good SEO configuration');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Restore failed');
    }
  };

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={SEO_HUB_TABS} ariaLabel="SEO & Search Growth sections" />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h2 className="text-sm font-bold text-[var(--fg)]">
            Master SEO Publishing Switch (SUPER_ADMIN)
          </h2>
          <p className="text-xs text-[var(--fg-muted)]">
            Current state: <strong>{paused ? 'PAUSED' : 'ACTIVE'}</strong>
          </p>
          <button
            type="button"
            onClick={() => void handleTogglePause()}
            className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white"
          >
            {paused ? 'Resume SEO Publishing' : 'Pause SEO Publishing'}
          </button>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h2 className="text-sm font-bold text-[var(--fg)]">
            Atomic Restore Last Known Good (SUPER_ADMIN)
          </h2>
          <p className="text-xs text-[var(--fg-muted)]">
            {lkgAt ? `Latest LKG snapshot: ${new Date(lkgAt).toLocaleString()}` : 'No LKG snapshot yet.'}
          </p>
          <button
            type="button"
            disabled={!lkgAt}
            onClick={() => setShowRestore(true)}
            className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
          >
            Restore Last Known Good
          </button>
        </section>
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-sm font-bold text-[var(--fg)]">
          SEO Revision History ({revisions.length})
        </h2>
        <div className="space-y-2">
          {revisions.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)] py-4">No revisions recorded yet.</p>
          ) : (
            revisions.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
              >
                <span className="font-mono text-[var(--fg)]">
                  {r.isLastKnownGood ? '★ [LKG] ' : ''}
                  {r.note || r.revisionType}
                </span>
                <span className="text-[var(--fg-muted)]">
                  {new Date(r.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      <AdminConfirmModal
        open={showRestore}
        title="Restore Last Known Good SEO"
        description="Restore technical robots.txt and /llms.txt directives from the latest LKG snapshot?"
        confirmLabel="Restore LKG"
        onCancel={() => setShowRestore(false)}
        onConfirm={() => void handleRestoreLkg()}
      />
    </div>
  );
}
