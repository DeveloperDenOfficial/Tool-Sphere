'use client';

import { Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface PlatformVariables {
  siteName: string;
  supportEmail: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowRegistrations: boolean;
  announcementEnabled: boolean;
  announcementText: string;
  freeMaxUploadMb: number;
  proMaxUploadMb: number;
  defaultFreeDailyRuns: number;
  enableAiTools: boolean;
  enablePdfTools: boolean;
  enableImageTools: boolean;
  enablePricingPage: boolean;
}

export function AdminVariablesClient() {
  const [form, setForm] = useState<PlatformVariables | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [unauth, setUnauth] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const data = await adminFetch<PlatformVariables>('/admin/settings/variables');
      setForm(data);
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load platform variables.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const updated = await adminFetch<PlatformVariables>('/admin/settings/variables', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setForm(updated);
      pushAdminToast('success', 'Platform variables saved.');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save variables.');
    } finally {
      setSaving(false);
    }
  }

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with an authorized admin account to edit platform variables and feature flags.
      </Notice>
    );
  }

  if (loading || !form) {
    return <div className="h-80 animate-pulse rounded-2xl border border-hairline bg-surface" />;
  }

  const set = <K extends keyof PlatformVariables>(k: K, v: PlatformVariables[K]) =>
    setForm((prev) => (prev ? { ...prev, [k]: v } : prev));

  return (
    <form onSubmit={save} className="space-y-6">
      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      <section className="space-y-4 rounded-2xl border border-hairline bg-surface p-5">
        <h2 className="font-display text-base font-bold text-ink-primary">General Identity &amp; Limits</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Site Name</span>
            <input
              type="text"
              required
              value={form.siteName}
              onChange={(e) => set('siteName', e.target.value)}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#0071e7]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Support Email</span>
            <input
              type="email"
              required
              value={form.supportEmail}
              onChange={(e) => set('supportEmail', e.target.value)}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#0071e7]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Free Max Upload (MB)</span>
            <input
              type="number"
              min={1}
              max={200}
              value={form.freeMaxUploadMb}
              onChange={(e) => set('freeMaxUploadMb', Number(e.target.value))}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-sm outline-none focus:border-[#0071e7]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Pro Max Upload (MB)</span>
            <input
              type="number"
              min={1}
              max={1000}
              value={form.proMaxUploadMb}
              onChange={(e) => set('proMaxUploadMb', Number(e.target.value))}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-sm outline-none focus:border-[#0071e7]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Free Daily Server Runs</span>
            <input
              type="number"
              min={1}
              max={10000}
              value={form.defaultFreeDailyRuns}
              onChange={(e) => set('defaultFreeDailyRuns', Number(e.target.value))}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-sm outline-none focus:border-[#0071e7]"
            />
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-hairline bg-surface p-5">
        <h2 className="font-display text-base font-bold text-ink-primary">Announcement Banner &amp; Maintenance</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Announcement Text</span>
            <input
              type="text"
              maxLength={200}
              value={form.announcementText}
              onChange={(e) => set('announcementText', e.target.value)}
              placeholder="e.g. New AI Background Studio is live!"
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#0071e7]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Maintenance Message</span>
            <input
              type="text"
              maxLength={240}
              value={form.maintenanceMessage}
              onChange={(e) => set('maintenanceMessage', e.target.value)}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#0071e7]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-xs font-semibold">
            <input type="checkbox" checked={form.announcementEnabled} onChange={(e) => set('announcementEnabled', e.target.checked)} />
            <span>Show Announcement Banner</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-xs font-semibold">
            <input type="checkbox" checked={form.allowRegistrations} onChange={(e) => set('allowRegistrations', e.target.checked)} />
            <span>Allow New Sign-Ups</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-400">
            <input type="checkbox" checked={form.maintenanceMode} onChange={(e) => set('maintenanceMode', e.target.checked)} />
            <span>Maintenance Mode</span>
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-hairline bg-surface p-5">
        <h2 className="font-display text-base font-bold text-ink-primary">Feature Flags</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-xs font-semibold">
            <input type="checkbox" checked={form.enableAiTools} onChange={(e) => set('enableAiTools', e.target.checked)} />
            <span>AI Tools</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-xs font-semibold">
            <input type="checkbox" checked={form.enablePdfTools} onChange={(e) => set('enablePdfTools', e.target.checked)} />
            <span>PDF Tools</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-xs font-semibold">
            <input type="checkbox" checked={form.enableImageTools} onChange={(e) => set('enableImageTools', e.target.checked)} />
            <span>Image Tools</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-xs font-semibold">
            <input type="checkbox" checked={form.enablePricingPage} onChange={(e) => set('enablePricingPage', e.target.checked)} />
            <span>Pricing Page</span>
          </label>
        </div>
      </section>

      <div className="flex justify-end">
        <Button variant="primary" size="md" type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save Platform Variables'}
        </Button>
      </div>
    </form>
  );
}
