'use client';

import { Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

const ALL_LOCALES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español (Spanish)' },
  { code: 'fr', label: 'Français (French)' },
  { code: 'de', label: 'Deutsch (German)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
] as const;

type LocaleCode = (typeof ALL_LOCALES)[number]['code'];

interface LanguagesConfig {
  defaultLocale: LocaleCode;
  enabledLocales: LocaleCode[];
  allowUserSwitch: boolean;
}

export function AdminLanguagesClient() {
  const [cfg, setCfg] = useState<LanguagesConfig>({
    defaultLocale: 'en',
    enabledLocales: ['en', 'es', 'fr', 'de', 'hi'],
    allowUserSwitch: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<LanguagesConfig>('/admin/settings/languages');
      setCfg(res);
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        pushAdminToast('error', err instanceof Error ? err.message : 'Failed to load language settings.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function toggleLocale(code: LocaleCode) {
    setCfg((prev) => {
      const exists = prev.enabledLocales.includes(code);
      if (exists && prev.enabledLocales.length === 1) return prev;
      const next = exists ? prev.enabledLocales.filter((c) => c !== code) : [...prev.enabledLocales, code];
      const nextDefault = next.includes(prev.defaultLocale) ? prev.defaultLocale : next[0]!;
      return { ...prev, enabledLocales: next, defaultLocale: nextDefault };
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await adminFetch<LanguagesConfig>('/admin/settings/languages', {
        method: 'PUT',
        body: JSON.stringify(cfg),
      });
      setCfg(saved);
      pushAdminToast('success', 'Language settings saved to live runtime.');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save languages.');
    } finally {
      setSaving(false);
    }
  }

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with an authorized admin account to manage platform languages.
      </Notice>
    );
  }

  if (loading) return <div className="h-56 animate-pulse rounded-2xl border border-hairline bg-surface" />;

  return (
    <form onSubmit={save} className="space-y-5 rounded-2xl border border-hairline bg-surface p-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-ink-muted">Default Locale</span>
          <select
            value={cfg.defaultLocale}
            onChange={(e) => setCfg({ ...cfg, defaultLocale: e.target.value as LocaleCode })}
            className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm"
          >
            {ALL_LOCALES.filter((l) => cfg.enabledLocales.includes(l.code)).map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 pt-5 text-sm">
          <input
            type="checkbox"
            checked={cfg.allowUserSwitch}
            onChange={(e) => setCfg({ ...cfg, allowUserSwitch: e.target.checked })}
          />
          <span>Show language switcher in public header</span>
        </label>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Enabled Languages</div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {ALL_LOCALES.map((loc) => (
            <label
              key={loc.code}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-hairline bg-inset px-3.5 py-2.5 text-sm"
            >
              <input
                type="checkbox"
                checked={cfg.enabledLocales.includes(loc.code)}
                onChange={() => toggleLocale(loc.code)}
              />
              <span>{loc.label}</span>
            </label>
          ))}
        </div>
      </div>

      <Button size="sm" variant="primary" type="submit" disabled={saving}>
        {saving ? 'Saving...' : 'Save Language Settings'}
      </Button>
    </form>
  );
}
