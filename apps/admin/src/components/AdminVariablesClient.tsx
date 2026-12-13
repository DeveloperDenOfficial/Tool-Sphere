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
      <Notice
        tone="info"
        title="Sign in required"
        action={
          <Link href="/login">
            <Button size="sm" variant="primary">Sign In</Button>
          </Link>
        }
      >
        Sign in with an authorized admin account to edit platform variables and feature flags.
      </Notice>
    );
  }

  if (loading || !form) {
    return <div className="h-80 animate-pulse pearl-card" />;
  }

  const set = <K extends keyof PlatformVariables>(k: K, v: PlatformVariables[K]) =>
    setForm((prev) => (prev ? { ...prev, [k]: v } : prev));

  return (
    <form onSubmit={(e) => void save(e)} className="space-y-5">
      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      <div className="pearl-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#0071e7]/12 text-[#0071e7] text-[10px] font-bold uppercase tracking-wider">
            Runtime Configuration
          </span>
          <h1 className="text-xl font-semibold text-[var(--fg)] tracking-tight mt-1">
            System Variables &amp; Feature Flags
          </h1>
          <p className="text-xs text-[var(--fg-muted)] mt-0.5">
            Changes apply immediately across the API and public Tool Sphere runtime.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="btn-sovereign px-5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Save Variables'}
        </button>
      </div>

      <section className="space-y-4 pearl-card p-6">
        <h2 className="text-sm font-bold text-[var(--fg)]">General Identity &amp; Upload Limits</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--fg-muted)]">Site Name</span>
            <input
              type="text"
              required
              value={form.siteName}
              onChange={(e) => set('siteName', e.target.value)}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--fg-muted)]">Support Email</span>
            <input
              type="email"
              required
              value={form.supportEmail}
              onChange={(e) => set('supportEmail', e.target.value)}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--fg-muted)]">Free Max Upload (MB)</span>
            <input
              type="number"
              min={1}
              max={200}
              value={form.freeMaxUploadMb}
              onChange={(e) => set('freeMaxUploadMb', Number(e.target.value))}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--fg-muted)]">Pro Max Upload (MB)</span>
            <input
              type="number"
              min={1}
              max={1000}
              value={form.proMaxUploadMb}
              onChange={(e) => set('proMaxUploadMb', Number(e.target.value))}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--fg-muted)]">Free Daily Server Runs</span>
            <input
              type="number"
              min={1}
              max={10000}
              value={form.defaultFreeDailyRuns}
              onChange={(e) => set('defaultFreeDailyRuns', Number(e.target.value))}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
            />
          </label>
        </div>
      </section>

      <section className="space-y-4 pearl-card p-6">
        <h2 className="text-sm font-bold text-[var(--fg)]">Announcement Banner &amp; Maintenance</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--fg-muted)]">Announcement Text</span>
            <input
              type="text"
              maxLength={200}
              value={form.announcementText}
              onChange={(e) => set('announcementText', e.target.value)}
              placeholder="e.g. New AI Background Studio is live!"
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--fg-muted)]">Maintenance Message</span>
            <input
              type="text"
              maxLength={240}
              value={form.maintenanceMessage}
              onChange={(e) => set('maintenanceMessage', e.target.value)}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="flex cursor-pointer items-center gap-2 glass-inset-panel px-3 py-2.5 text-xs font-semibold text-[var(--fg)]">
            <input
              type="checkbox"
              checked={form.announcementEnabled}
              onChange={(e) => set('announcementEnabled', e.target.checked)}
              className="accent-[#0071e7]"
            />
            <span>Show Announcement Banner</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 glass-inset-panel px-3 py-2.5 text-xs font-semibold text-[var(--fg)]">
            <input
              type="checkbox"
              checked={form.allowRegistrations}
              onChange={(e) => set('allowRegistrations', e.target.checked)}
              className="accent-[#0071e7]"
            />
            <span>Allow New Sign-Ups</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 glass-inset-panel px-3 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
            <input
              type="checkbox"
              checked={form.maintenanceMode}
              onChange={(e) => set('maintenanceMode', e.target.checked)}
              className="accent-rose-600"
            />
            <span>Maintenance Mode</span>
          </label>
        </div>
      </section>

      <section className="space-y-4 pearl-card p-6">
        <h2 className="text-sm font-bold text-[var(--fg)]">Feature Flags</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="flex cursor-pointer items-center gap-2 glass-inset-panel px-3 py-2.5 text-xs font-semibold text-[var(--fg)]">
            <input
              type="checkbox"
              checked={form.enableAiTools}
              onChange={(e) => set('enableAiTools', e.target.checked)}
              className="accent-[#0071e7]"
            />
            <span>AI Tools</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 glass-inset-panel px-3 py-2.5 text-xs font-semibold text-[var(--fg)]">
            <input
              type="checkbox"
              checked={form.enablePdfTools}
              onChange={(e) => set('enablePdfTools', e.target.checked)}
              className="accent-[#0071e7]"
            />
            <span>PDF Tools</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 glass-inset-panel px-3 py-2.5 text-xs font-semibold text-[var(--fg)]">
            <input
              type="checkbox"
              checked={form.enableImageTools}
              onChange={(e) => set('enableImageTools', e.target.checked)}
              className="accent-[#0071e7]"
            />
            <span>Image Tools</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 glass-inset-panel px-3 py-2.5 text-xs font-semibold text-[var(--fg)]">
            <input
              type="checkbox"
              checked={form.enablePricingPage}
              onChange={(e) => set('enablePricingPage', e.target.checked)}
              className="accent-[#0071e7]"
            />
            <span>Pricing Page</span>
          </label>
        </div>
      </section>
    </form>
  );
}
