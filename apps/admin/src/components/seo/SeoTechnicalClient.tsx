'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminConfirmModal } from '../AdminConfirmModal';
import { AdminHubTabs, SEO_HUB_TABS } from '../AdminHubTabs';
import { pushAdminToast } from '../AdminToastHost';

interface RedirectRow {
  id: string;
  fromPath: string;
  toPath: string;
  statusCode: number;
  isActive: boolean;
}

interface EntityOverrideRow {
  id: string;
  entityType: 'TOOL' | 'CATEGORY';
  entityId: string;
  isIndexable: boolean;
  reason: string | null;
}

export function SeoTechnicalClient() {
  const [redirects, setRedirects] = useState<RedirectRow[]>([]);
  const [overrides, setOverrides] = useState<EntityOverrideRow[]>([]);
  const [sourcePath, setSourcePath] = useState('');
  const [destinationPath, setDestinationPath] = useState('');
  const [statusCode, setStatusCode] = useState<301 | 302>(301);
  const [delRedirect, setDelRedirect] = useState<RedirectRow | null>(null);

  const [entityType, setEntityType] = useState<'TOOL' | 'CATEGORY'>('TOOL');
  const [entityId, setEntityId] = useState('');
  const [entityIndexable, setEntityIndexable] = useState(true);
  const [robotsExtra, setRobotsExtra] = useState('');

  const load = useCallback(async () => {
    const [r, o, tech] = await Promise.all([
      adminFetch<RedirectRow[]>('/admin/seo/redirects'),
      adminFetch<EntityOverrideRow[]>('/admin/seo/entity-overrides'),
      adminFetch<{ robotsExtra: string }>('/admin/seo/technical'),
    ]);
    setRedirects(r);
    setOverrides(o);
    setRobotsExtra(tech.robotsExtra ?? '');
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load technical SEO'),
    );
  }, [load]);

  const handleSaveRedirect = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/admin/seo/redirects', {
        method: 'POST',
        body: JSON.stringify({ sourcePath, destinationPath, statusCode }),
      });
      setSourcePath('');
      setDestinationPath('');
      pushAdminToast('success', 'Redirect saved');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save redirect');
    }
  };

  const handleDeleteRedirect = async () => {
    if (!delRedirect) return;
    try {
      await adminFetch(`/admin/seo/redirects/${delRedirect.id}`, { method: 'DELETE' });
      setDelRedirect(null);
      pushAdminToast('success', 'Redirect deleted');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleSaveOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/admin/seo/entity-overrides', {
        method: 'POST',
        body: JSON.stringify({ entityType, entityId, isIndexable: entityIndexable }),
      });
      setEntityId('');
      pushAdminToast('success', 'Entity indexing override saved');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save override');
    }
  };

  const handleDeleteOverride = async (id: string) => {
    try {
      await adminFetch(`/admin/seo/entity-overrides/${id}`, { method: 'DELETE' });
      pushAdminToast('success', 'Override removed');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleSaveRobots = async () => {
    try {
      await adminFetch('/admin/seo/technical', {
        method: 'PUT',
        body: JSON.stringify({ robotsExtra }),
      });
      pushAdminToast('success', 'robots.txt directives updated');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save robots config');
    }
  };

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={SEO_HUB_TABS} ariaLabel="SEO & Search Growth sections" />

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-sm font-bold text-[var(--fg)]">301 / 302 Redirect Manager</h2>
        <form
          onSubmit={(e) => void handleSaveRedirect(e)}
          className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <input
            required
            value={sourcePath}
            onChange={(e) => setSourcePath(e.target.value)}
            placeholder="/old-tool-path"
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <input
            required
            value={destinationPath}
            onChange={(e) => setDestinationPath(e.target.value)}
            placeholder="/tools/new-tool-path"
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <select
            value={statusCode}
            onChange={(e) => setStatusCode(Number(e.target.value) === 302 ? 302 : 301)}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          >
            <option value={301}>301 Permanent</option>
            <option value={302}>302 Temporary</option>
          </select>
          <button
            type="submit"
            className="h-9 rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-white"
          >
            + Save Redirect
          </button>
        </form>
        <div className="space-y-2">
          {redirects.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
            >
              <span className="font-mono text-[var(--fg)]">
                [{r.statusCode}] {r.fromPath} â†’ {r.toPath}
              </span>
              <button
                type="button"
                onClick={() => setDelRedirect(r)}
                className="text-rose-700 dark:text-rose-400 font-semibold hover:underline"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h2 className="text-sm font-bold text-[var(--fg)]">
          Selective Tool / Category Indexing Overrides
        </h2>
        <form
          onSubmit={(e) => void handleSaveOverride(e)}
          className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center"
        >
          <select
            value={entityType}
            onChange={(e) => setEntityType(e.target.value === 'CATEGORY' ? 'CATEGORY' : 'TOOL')}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          >
            <option value="TOOL">TOOL</option>
            <option value="CATEGORY">CATEGORY</option>
          </select>
          <input
            required
            value={entityId}
            onChange={(e) => setEntityId(e.target.value)}
            placeholder="slug (e.g. merge-pdf)"
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <label className="inline-flex items-center gap-2 text-xs text-[var(--fg)]">
            <input
              type="checkbox"
              checked={entityIndexable}
              onChange={(e) => setEntityIndexable(e.target.checked)}
            />
            Indexable
          </label>
          <button
            type="submit"
            className="h-9 rounded-xl bg-[var(--primary)] px-4 text-xs font-semibold text-white"
          >
            Save Override
          </button>
        </form>
        <div className="space-y-2">
          {overrides.map((o) => (
            <div
              key={o.id}
              className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
            >
              <span className="font-mono text-[var(--fg)]">
                {o.entityType}:{o.entityId} Â· {o.isIndexable ? 'index' : 'noindex'}
              </span>
              <button
                type="button"
                onClick={() => void handleDeleteOverride(o.id)}
                className="text-rose-700 dark:text-rose-400 font-semibold hover:underline"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[var(--fg)]">Additional robots.txt Directives</h2>
          <button
            type="button"
            onClick={() => void handleSaveRobots()}
            className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white"
          >
            Save Robots Config
          </button>
        </div>
        <textarea
          rows={6}
          value={robotsExtra}
          onChange={(e) => setRobotsExtra(e.target.value)}
          className="w-full font-mono rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--fg)]"
        />
      </section>

      <AdminConfirmModal
        open={Boolean(delRedirect)}
        title="Delete Redirect"
        description={`Remove redirect from "${delRedirect?.fromPath ?? ''}"?`}
        confirmLabel="Delete"
        onCancel={() => setDelRedirect(null)}
        onConfirm={() => void handleDeleteRedirect()}
      />
    </div>
  );
}
