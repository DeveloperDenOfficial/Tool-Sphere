'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { adminFetch } from '@/lib/adminApi';

interface AdminLanguageItem {
  code: string;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
  isEnabled: boolean;
  isDefault: boolean;
  isStarter?: boolean;
  builtInKeyCount?: number;
  hasCustomFile: boolean;
  uploadedKeyCount: number;
  updatedAt: string | null;
}

interface WorldLanguageDef {
  code: string;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

interface TranslationProviderItem {
  id: 'free_auto' | 'rapidrouter' | 'gemini' | 'deepl' | 'google_cloud';
  name: string;
  vaultKeyName: string | null;
  enabled: boolean;
  hasKey: boolean;
  activeForRouting: boolean;
}

interface CatalogResponse {
  bundleVersion: string;
  masterEn: Record<string, string>;
  starterLanguageCodes: string[];
  starterPacks: Record<string, Record<string, string>>;
  worldLanguages: WorldLanguageDef[];
}

const EDITOR_PAGE_SIZE = 40;

export function AdminLanguagesClient() {
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [languages, setLanguages] = useState<AdminLanguageItem[]>([]);
  const [bundleVersion, setBundleVersion] = useState('V1-TS');
  const [masterEn, setMasterEn] = useState<Record<string, string>>({});
  const [starterCodes, setStarterCodes] = useState<string[]>(['en', 'es', 'ar', 'hi']);
  const [starterPacks, setStarterPacks] = useState<Record<string, Record<string, string>>>({});
  const [worldLanguages, setWorldLanguages] = useState<WorldLanguageDef[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [autoTranslating, setAutoTranslating] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [dailySyncEnabled, setDailySyncEnabled] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [selectedPreset, setSelectedPreset] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [nativeName, setNativeName] = useState('');
  const [dir, setDir] = useState<'ltr' | 'rtl'>('ltr');
  const [parsedMessages, setParsedMessages] = useState<Record<string, string> | null>(null);
  const [uploadStats, setUploadStats] = useState<string | null>(null);

  const [providers, setProviders] = useState<TranslationProviderItem[]>([]);
  const [testingProviderId, setTestingProviderId] = useState<string | null>(null);
  const [testResultMsg, setTestResultMsg] = useState<string | null>(null);
  const [visitorDemand, setVisitorDemand] = useState<
    Array<{ code: string; count: number; lastSeenAt: string | null }>
  >([]);

  const [confirmDeleteCode, setConfirmDeleteCode] = useState<string | null>(null);
  const [confirmResetCode, setConfirmResetCode] = useState<string | null>(null);
  const [resettingCode, setResettingCode] = useState<string | null>(null);

  // Inline Key & Override Editor Modal State
  const [editorLang, setEditorLang] = useState<AdminLanguageItem | null>(null);
  const [editorLoading, setEditorLoading] = useState(false);
  const [editorSaving, setEditorSaving] = useState(false);
  const [editorAutoTranslating, setEditorAutoTranslating] = useState(false);
  const [editorDefaults, setEditorDefaults] = useState<Record<string, string>>({});
  const [editorDraft, setEditorDraft] = useState<Record<string, string>>({});
  const [editorFilter, setEditorFilter] = useState<'all' | 'overrides' | 'missing'>('all');
  const [editorQuery, setEditorQuery] = useState('');
  const [editorPage, setEditorPage] = useState(1);

  const masterKeyCount = Object.keys(masterEn).length;

  const loadLanguages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{
        bundleVersion?: string;
        languages: AdminLanguageItem[];
      }>('/admin/i18n-packs');
      setLanguages(Array.isArray(res?.languages) ? res.languages : []);
      if (res?.bundleVersion) setBundleVersion(res.bundleVersion);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load languages.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadProviders = useCallback(async () => {
    try {
      const res = await adminFetch<{ providers?: TranslationProviderItem[] }>(
        '/admin/i18n-packs/providers',
      );
      if (Array.isArray(res?.providers)) setProviders(res.providers);
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    void loadLanguages();
    void loadProviders();
    void adminFetch<CatalogResponse>('/admin/i18n-packs/catalog')
      .then((c) => {
        if (c?.bundleVersion) setBundleVersion(c.bundleVersion);
        if (c?.masterEn) setMasterEn(c.masterEn);
        if (Array.isArray(c?.starterLanguageCodes)) setStarterCodes(c.starterLanguageCodes);
        if (c?.starterPacks) setStarterPacks(c.starterPacks);
        if (Array.isArray(c?.worldLanguages)) setWorldLanguages(c.worldLanguages);
      })
      .catch(() => undefined);
    void adminFetch<{ enabled: boolean }>('/admin/i18n-packs/daily-sync')
      .then((r) => {
        if (typeof r?.enabled === 'boolean') setDailySyncEnabled(r.enabled);
      })
      .catch(() => undefined);
    void adminFetch<{ items?: Array<{ code: string; count: number; lastSeenAt: string | null }> }>(
      '/admin/i18n-packs/demand',
    )
      .then((r) => {
        if (Array.isArray(r?.items)) setVisitorDemand(r.items);
      })
      .catch(() => undefined);
  }, [loadLanguages, loadProviders]);

  const handleSelectWorldLanguage = (presetCode: string) => {
    setSelectedPreset(presetCode);
    const found = worldLanguages.find((l) => l.code === presetCode);
    if (found) {
      setCode(found.code);
      setName(found.name);
      setNativeName(found.nativeName);
      setDir(found.dir);
    }
  };

  const triggerDownloadJson = (filename: string, data: Record<string, string>) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadTemplate = () => {
    triggerDownloadJson('en.json', masterEn);
    setSuccessMsg(
      'Downloaded English master template (en.json). Translate values and upload or edit inline below.',
    );
  };

  const handleDownloadPack = async (langCode: string) => {
    setErrorMsg(null);
    try {
      const res = await adminFetch<{ messages?: Record<string, string> }>(
        `/admin/i18n-packs/${encodeURIComponent(langCode)}/pack`,
      );
      const merged = {
        ...masterEn,
        ...(starterPacks[langCode.toLowerCase()] ?? {}),
        ...(res?.messages ?? {}),
      };
      triggerDownloadJson(`${langCode}.json`, merged);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not download language file.');
    }
  };

  const handleDownloadMissingOnly = async (langCode: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await adminFetch<{ messages?: Record<string, string> }>(
        `/admin/i18n-packs/${encodeURIComponent(langCode)}/pack`,
      );
      const current = {
        ...(starterPacks[langCode.toLowerCase()] ?? {}),
        ...(res?.messages ?? {}),
      };
      const missing: Record<string, string> = {};
      for (const [k, enVal] of Object.entries(masterEn)) {
        const val = current[k];
        if (!val || val.trim() === enVal.trim()) missing[k] = enVal;
      }
      const missingCount = Object.keys(missing).length;
      if (missingCount === 0) {
        setSuccessMsg(`${langCode.toUpperCase()} is 100% translated — zero missing keys!`);
        return;
      }
      triggerDownloadJson(`${langCode}-missing-${missingCount}.json`, missing);
      setSuccessMsg(`Exported ${missingCount} untranslated keys for ${langCode.toUpperCase()}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not inspect missing keys.');
    }
  };

  const handleToggleDailySync = async (enabled: boolean) => {
    setDailySyncEnabled(enabled);
    try {
      await adminFetch('/admin/i18n-packs/daily-sync', {
        method: 'PUT',
        body: JSON.stringify({ enabled }),
      });
      setSuccessMsg(`Daily auto-sync ${enabled ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      setDailySyncEnabled(!enabled);
      setErrorMsg(err instanceof Error ? err.message : 'Could not update daily sync.');
    }
  };

  const pollSyncJob = async (jobId: string, label: string) => {
    for (let i = 0; i < 120; i++) {
      if (!isMountedRef.current) return null;
      await new Promise((r) => setTimeout(r, 1500));
      const job = await adminFetch<{
        status: 'running' | 'completed' | 'failed';
        translatedTotal: number;
        failedTotal: number;
        error: string | null;
      }>(`/admin/i18n-packs/sync-jobs/${encodeURIComponent(jobId)}`);
      if (job.status === 'running') continue;
      if (job.status === 'failed') throw new Error(job.error || `${label} failed.`);
      return job;
    }
    throw new Error(`${label} timed out while running in background.`);
  };

  const handleSyncAllLanguages = async () => {
    const activeCodes = languages
      .filter((l) => l.isEnabled && l.code !== 'en')
      .map((l) => l.code);
    if (activeCodes.length === 0) {
      setErrorMsg('No active non-English languages to sync.');
      return;
    }
    setSyncingAll(true);
    setErrorMsg(null);
    setSuccessMsg(`Starting sync for ${activeCodes.length} active language(s)...`);
    try {
      const started = await adminFetch<{ jobId: string }>('/admin/i18n-packs/sync-jobs', {
        method: 'POST',
        body: JSON.stringify({ codes: activeCodes, onlyMissing: true }),
      });
      const job = await pollSyncJob(started.jobId, 'Sync all');
      if (job) {
        const errDetail = job.error ? ` Reason: ${job.error}` : '';
        if (job.translatedTotal === 0 && job.failedTotal > 0) {
          setSuccessMsg(null);
          setErrorMsg(
            `Sync finished with 0 translated and ${job.failedTotal} failed.${errDetail}`,
          );
        } else {
          setSuccessMsg(
            `Synced ${activeCodes.length} language(s): ${job.translatedTotal} translated${job.failedTotal > 0 ? `, ${job.failedTotal} failed.${errDetail}` : '.'}`,
          );
        }
      }
      await loadLanguages();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncingAll(false);
    }
  };

  const handleToggleProvider = async (
    id: TranslationProviderItem['id'],
    nextEnabled: boolean,
  ) => {
    setErrorMsg(null);
    setTestResultMsg(null);
    const payload: Record<string, boolean> = {};
    if (id === 'free_auto') payload.freeAutoFlowEnabled = nextEnabled;
    if (id === 'rapidrouter') payload.rapidRouterEnabled = nextEnabled;
    if (id === 'gemini') payload.geminiEnabled = nextEnabled;
    if (id === 'deepl') payload.deeplEnabled = nextEnabled;
    if (id === 'google_cloud') payload.googleCloudEnabled = nextEnabled;
    try {
      const res = await adminFetch<{ providers?: TranslationProviderItem[] }>(
        '/admin/i18n-packs/providers',
        { method: 'PUT', body: JSON.stringify(payload) },
      );
      if (Array.isArray(res?.providers)) setProviders(res.providers);
      setSuccessMsg(`Updated translation provider (${nextEnabled ? 'Enabled' : 'Disabled'}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update provider toggle.');
    }
  };

  const handleTestProvider = async (
    provider: 'auto_chain' | TranslationProviderItem['id'],
  ) => {
    setTestingProviderId(provider);
    setErrorMsg(null);
    setTestResultMsg(null);
    try {
      const res = await adminFetch<{
        ok: boolean;
        provider: string;
        latencyMs: number;
        sample?: string;
        error?: string;
      }>('/admin/i18n-packs/providers/test', {
        method: 'POST',
        body: JSON.stringify({ provider }),
      });
      if (!res.ok) throw new Error(res.error || 'Provider test failed.');
      setTestResultMsg(
        `OK via ${res.provider} (${res.latencyMs}ms)${res.sample ? ` · ${res.sample}` : ''}`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Provider test failed.');
    } finally {
      setTestingProviderId(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setUploadStats(null);
    setParsedMessages(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const json = JSON.parse(await file.text()) as unknown;
      if (!json || typeof json !== 'object' || Array.isArray(json)) {
        throw new Error('File must be a simple JSON object of key/value text labels.');
      }
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(json)) {
        if (typeof k === 'string' && typeof v === 'string' && k.trim() && v.trim()) {
          clean[k.trim()] = v.trim();
        }
      }
      const count = Object.keys(clean).length;
      if (count === 0) throw new Error('No valid translations found in JSON.');
      const matched = Object.keys(masterEn).filter((k) => Boolean(clean[k])).length;
      const pct = masterKeyCount > 0 ? Math.min(100, Math.round((matched / masterKeyCount) * 100)) : 0;
      setParsedMessages(clean);
      setUploadStats(`Valid JSON loaded: ${count} labels (${matched}/${masterKeyCount} core keys — ${pct}% complete).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid JSON file.');
    }
  };

  const handleSaveManualJson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await adminFetch(`/admin/i18n-packs/${encodeURIComponent(code)}`, {
        method: 'PUT',
        body: JSON.stringify({
          name,
          nativeName,
          dir,
          isEnabled: true,
          ...(parsedMessages ? { messages: parsedMessages } : {}),
        }),
      });
      setSuccessMsg(`Saved ${name || code.toUpperCase()} (${code.toUpperCase()}).`);
      setParsedMessages(null);
      setUploadStats(null);
      await loadLanguages();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save language pack.');
    } finally {
      setSaving(false);
    }
  };

  const handleAutoTranslateAndSave = async () => {
    if (!code || code === 'en') return;
    setAutoTranslating(true);
    setErrorMsg(null);
    setSuccessMsg(`Adding ${name} (${code.toUpperCase()}) and translating in background...`);
    try {
      await adminFetch(`/admin/i18n-packs/${encodeURIComponent(code)}`, {
        method: 'PUT',
        body: JSON.stringify({ name, nativeName, dir, isEnabled: true }),
      });
      const started = await adminFetch<{ jobId: string }>('/admin/i18n-packs/sync-jobs', {
        method: 'POST',
        body: JSON.stringify({ codes: [code], onlyMissing: true }),
      });
      const job = await pollSyncJob(started.jobId, 'Auto-translation');
      if (job) {
        const errDetail = job.error ? ` Reason: ${job.error}` : '';
        if (job.translatedTotal === 0 && job.failedTotal > 0) {
          setSuccessMsg(null);
          setErrorMsg(
            `${name} (${code.toUpperCase()}) added, but 0 keys translated (${job.failedTotal} failed).${errDetail}`,
          );
        } else {
          setSuccessMsg(
            `${name} (${code.toUpperCase()}) is live: ${job.translatedTotal} keys translated${job.failedTotal > 0 ? ` (${job.failedTotal} failed.${errDetail})` : ''}.`,
          );
        }
      }
      setSelectedPreset('');
      setCode('');
      setName('');
      setNativeName('');
      await loadLanguages();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Auto-translation failed.');
    } finally {
      setAutoTranslating(false);
    }
  };

  const handleToggleEnabled = async (lang: AdminLanguageItem) => {
    setErrorMsg(null);
    try {
      await adminFetch(`/admin/i18n-packs/${encodeURIComponent(lang.code)}/toggle`, {
        method: 'PATCH',
        body: JSON.stringify({ isEnabled: !lang.isEnabled }),
      });
      await loadLanguages();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to toggle language.');
    }
  };

  const handleResetToDefaults = async (lang: AdminLanguageItem) => {
    if (confirmResetCode !== lang.code) {
      setConfirmResetCode(lang.code);
      return;
    }
    setResettingCode(lang.code);
    setConfirmResetCode(null);
    setErrorMsg(null);
    try {
      const res = await adminFetch<{ deletedOverrides: number }>(
        `/admin/i18n-packs/${encodeURIComponent(lang.code)}/reset`,
        { method: 'POST' },
      );
      setSuccessMsg(
        `Reset ${lang.name} to code defaults (cleared ${res.deletedOverrides} DB override(s)).`,
      );
      if (editorLang?.code === lang.code) {
        setEditorDefaults(starterPacks[lang.code.toLowerCase()] ?? {});
        setEditorDraft({ ...(starterPacks[lang.code.toLowerCase()] ?? {}) });
      }
      await loadLanguages();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setResettingCode(null);
    }
  };

  const handleDelete = async (lang: AdminLanguageItem) => {
    if (confirmDeleteCode !== lang.code) {
      setConfirmDeleteCode(lang.code);
      return;
    }
    setConfirmDeleteCode(null);
    setErrorMsg(null);
    try {
      await adminFetch(`/admin/i18n-packs/${encodeURIComponent(lang.code)}`, {
        method: 'DELETE',
      });
      setSuccessMsg(`Deleted ${lang.name} (${lang.code.toUpperCase()}).`);
      await loadLanguages();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleOpenInlineEditor = async (lang: AdminLanguageItem) => {
    setEditorLang(lang);
    setEditorLoading(true);
    setEditorQuery('');
    setEditorFilter('all');
    setEditorPage(1);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await adminFetch<{
        defaults?: Record<string, string>;
        messages?: Record<string, string>;
      }>(`/admin/i18n-packs/${encodeURIComponent(lang.code)}/pack`);
      const defaults = res?.defaults ?? starterPacks[lang.code.toLowerCase()] ?? {};
      const overrides = res?.messages ?? {};
      setEditorDefaults(defaults);
      setEditorDraft({ ...defaults, ...overrides });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load translation keys.');
    } finally {
      setEditorLoading(false);
    }
  };

  const handleSaveInlineOverrides = async () => {
    if (!editorLang) return;
    const lc = editorLang.code.toLowerCase();
    const isStarter = starterCodes.includes(lc);
    setEditorSaving(true);
    setErrorMsg(null);
    try {
      const payload: Record<string, string> = {};
      if (isStarter) {
        for (const [k, raw] of Object.entries(editorDraft)) {
          const val = raw.trim();
          const defVal = (editorDefaults[k] ?? '').trim();
          if (val && val !== defVal) payload[k] = val;
        }
      } else {
        for (const [k, raw] of Object.entries(editorDraft)) {
          const val = raw.trim();
          if (val) payload[k] = val;
        }
      }
      await adminFetch(`/admin/i18n-packs/${encodeURIComponent(lc)}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editorLang.name,
          nativeName: editorLang.nativeName,
          dir: editorLang.dir,
          isEnabled: editorLang.isEnabled,
          messages: payload,
        }),
      });
      setSuccessMsg(
        isStarter
          ? `Saved ${Object.keys(payload).length} custom override(s) for ${editorLang.name}.`
          : `Saved ${Object.keys(payload).length} translation(s) for ${editorLang.name}.`,
      );
      setEditorLang(null);
      await loadLanguages();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save inline changes.');
    } finally {
      setEditorSaving(false);
    }
  };

  const handleAutoTranslateEditorMissing = async () => {
    if (!editorLang || editorLang.code === 'en') return;
    const lc = editorLang.code.toLowerCase();
    setEditorAutoTranslating(true);
    setErrorMsg(null);
    try {
      const started = await adminFetch<{ jobId: string }>('/admin/i18n-packs/sync-jobs', {
        method: 'POST',
        body: JSON.stringify({ codes: [lc], onlyMissing: true }),
      });
      const job = await pollSyncJob(started.jobId, 'Auto-translate missing');
      const refreshed = await adminFetch<{
        defaults?: Record<string, string>;
        messages?: Record<string, string>;
      }>(`/admin/i18n-packs/${encodeURIComponent(lc)}/pack`);
      const defaults = refreshed?.defaults ?? starterPacks[lc] ?? {};
      const overrides = refreshed?.messages ?? {};
      setEditorDefaults(defaults);
      setEditorDraft((prev) => ({
        ...defaults,
        ...overrides,
        ...Object.fromEntries(Object.entries(prev).filter(([, v]) => v.trim() !== '')),
      }));
      if (job) {
        setSuccessMsg(`Auto-translated ${job.translatedTotal} missing ${editorLang.name} keys.`);
      }
      await loadLanguages();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not auto-translate missing keys.');
    } finally {
      setEditorAutoTranslating(false);
    }
  };

  const editorAllKeys = useMemo(() => {
    return Array.from(new Set([...Object.keys(masterEn), ...Object.keys(editorDraft)]));
  }, [masterEn, editorDraft]);

  const editorFilteredKeys = useMemo(() => {
    const q = editorQuery.trim().toLowerCase();
    return editorAllKeys.filter((k) => {
      const enVal = masterEn[k] ?? '';
      const defVal = editorDefaults[k] ?? '';
      const curVal = editorDraft[k] ?? '';
      if (editorFilter === 'overrides') {
        if (!curVal.trim() || curVal.trim() === defVal.trim()) return false;
      } else if (editorFilter === 'missing') {
        if (curVal.trim()) return false;
      }
      if (!q) return true;
      return (
        k.toLowerCase().includes(q) ||
        enVal.toLowerCase().includes(q) ||
        curVal.toLowerCase().includes(q)
      );
    });
  }, [editorAllKeys, editorFilter, editorQuery, editorDefaults, editorDraft, masterEn]);

  const editorTotalPages = Math.max(1, Math.ceil(editorFilteredKeys.length / EDITOR_PAGE_SIZE));
  const editorPagedKeys = editorFilteredKeys.slice(
    (editorPage - 1) * EDITOR_PAGE_SIZE,
    editorPage * EDITOR_PAGE_SIZE,
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header matching GCS Languages & Translations */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ui-primary)]">
            CMS &amp; Growth · Single Source (@toolsphere/i18n {bundleVersion})
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            Languages &amp; Translations
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Built-in starter packs stay automatically synchronized with deployed code; Postgres stores only custom overrides &amp; extra languages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={dailySyncEnabled}
              onChange={(e) => void handleToggleDailySync(e.target.checked)}
              className="h-4 w-4 accent-[#0071e7]"
            />
            Daily Auto-Sync
          </label>
          <button
            type="button"
            onClick={() => void handleSyncAllLanguages()}
            disabled={syncingAll}
            className="cursor-pointer rounded-full border border-[#0071e7]/40 bg-[#0071e7]/10 px-4 py-2 text-xs font-bold text-[#0071e7] transition hover:bg-[#0071e7]/15 disabled:opacity-50 dark:text-[#4da3ff]"
          >
            {syncingAll ? 'Syncing All...' : 'Sync All Active Languages'}
          </button>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] transition hover:border-[var(--ui-primary)]"
          >
            Download Template (en.json)
          </button>
        </div>
      </div>

      {errorMsg ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs font-semibold text-rose-700 dark:text-rose-400">
          {errorMsg}
        </div>
      ) : null}
      {successMsg ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          {successMsg}
        </div>
      ) : null}

      {/* Translation Engine & API Providers */}
      <section className="pearl-card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              Translation Engine &amp; API Providers
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Always tries <strong>Free Auto Flow</strong> first, then falls back <strong>randomly</strong> across whichever APIs below are enabled &amp; have a saved key in API Keys Vault.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/settings/api-keys"
              className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--ui-primary)]"
            >
              Manage Keys in Vault
            </Link>
            <button
              type="button"
              disabled={testingProviderId !== null}
              onClick={() => void handleTestProvider('auto_chain')}
              className="btn-sovereign px-4 py-1.5 text-xs disabled:opacity-50"
            >
              {testingProviderId === 'auto_chain' ? 'Testing...' : 'Test Auto Chain'}
            </button>
          </div>
        </div>

        {testResultMsg ? (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            {testResultMsg}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {providers.map((p) => (
            <div
              key={p.id}
              className="glass-inset-panel space-y-2.5 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-[var(--text-primary)]">
                    {p.name}
                  </div>
                  <div className="text-[10px] text-[var(--text-secondary)]">
                    {p.id === 'free_auto'
                      ? 'Best-effort free endpoints (may be rate-limited on cloud IPs)'
                      : p.hasKey
                        ? `Key Saved (${p.vaultKeyName})`
                        : `No Key (${p.vaultKeyName})`}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    !p.enabled
                      ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      : p.activeForRouting
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {!p.enabled ? 'Disabled' : p.activeForRouting ? 'Active' : 'Needs Key'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                  <input
                    type="checkbox"
                    checked={p.enabled}
                    onChange={(e) => void handleToggleProvider(p.id, e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#0071e7]"
                  />
                  {p.enabled ? 'Enabled' : 'Disabled'}
                </label>
                <button
                  type="button"
                  disabled={testingProviderId !== null || (p.id !== 'free_auto' && !p.hasKey)}
                  onClick={() => void handleTestProvider(p.id)}
                  className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-bold text-[var(--text-primary)] hover:border-[var(--ui-primary)] disabled:opacity-40"
                >
                  {testingProviderId === p.id ? 'Testing...' : 'Test API'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Add a New Language */}
      <form onSubmit={handleSaveManualJson} className="pearl-card space-y-4 p-6">
        <div>
          <h2 className="text-sm font-bold text-[var(--text-primary)]">Add a New Language</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Pick a new language below and click <strong>Add &amp; Auto-Translate</strong> — it translates automatically in the background and goes live. Use <strong>Edit Keys</strong> below anytime for inline edits.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[240px] flex-1 space-y-1.5">
            <label className="text-xs font-semibold text-[var(--text-secondary)]">
              Pick Language to Add
            </label>
            <select
              value={selectedPreset}
              onChange={(e) => handleSelectWorldLanguage(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--text-primary)]"
            >
              <option value="">Choose a language...</option>
              {worldLanguages.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name} — {l.nativeName} ({l.code.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => void handleAutoTranslateAndSave()}
            disabled={autoTranslating || saving || !code || code === 'en'}
            className="h-10 cursor-pointer rounded-full bg-emerald-600 px-5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-40"
          >
            {autoTranslating ? 'Auto-Translating...' : 'Add & Auto-Translate'}
          </button>
        </div>

        {visitorDemand.length > 0 ? (
          <div className="space-y-2 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5">
            <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
              Visitor Language Demand (Unsupported Browser Languages Detected)
            </div>
            <div className="flex flex-wrap gap-2">
              {visitorDemand.map((d) => {
                const match = worldLanguages.find((w) => w.code === d.code);
                return (
                  <button
                    key={d.code}
                    type="button"
                    onClick={() => handleSelectWorldLanguage(d.code)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-500/30 bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)]"
                  >
                    <span>
                      {match ? `${match.name} (${d.code.toUpperCase()})` : d.code.toUpperCase()}
                    </span>
                    <span className="font-mono text-[10px] text-amber-700 dark:text-amber-300">
                      {d.count} {d.count === 1 ? 'visit' : 'visits'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <details className="pt-1 text-xs text-[var(--text-secondary)]">
          <summary className="cursor-pointer font-semibold hover:text-[var(--text-primary)]">
            Advanced: Manual JSON Upload (Optional)
          </summary>
          <div className="glass-inset-panel mt-3 flex flex-wrap items-center justify-between gap-3 p-3.5">
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleFileChange(e)}
              className="text-xs text-[var(--text-secondary)] file:mr-3 file:rounded-full file:border-0 file:bg-[#0071e7]/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#0071e7]"
            />
            <button
              type="submit"
              disabled={saving || autoTranslating || !code}
              className="btn-sovereign px-4 py-2 text-xs disabled:opacity-40"
            >
              {saving ? 'Saving...' : 'Upload & Save JSON'}
            </button>
          </div>
          {uploadStats ? (
            <p className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {uploadStats}
            </p>
          ) : null}
        </details>
      </form>

      {/* Installed Languages List */}
      <div className="pearl-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-6 py-4">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            Installed Languages ({languages.length})
          </h2>
          <span className="text-[11px] text-[var(--text-muted)]">
            Master English: {masterKeyCount} keys · Starter packs auto-sync on every deploy
          </span>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-[var(--text-secondary)]">Loading languages...</div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {languages.map((lang) => {
              const isStarter = lang.isStarter ?? starterCodes.includes(lang.code.toLowerCase());
              const builtInCount =
                lang.builtInKeyCount ?? Object.keys(starterPacks[lang.code.toLowerCase()] ?? {}).length;
              return (
                <div
                  key={lang.code}
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs font-extrabold uppercase text-[var(--text-primary)]">
                      {lang.code}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                        <span>{lang.name}</span>
                        <span className="text-xs font-normal text-[var(--text-secondary)]">
                          ({lang.nativeName})
                        </span>
                        {lang.dir === 'rtl' ? (
                          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                            RTL
                          </span>
                        ) : null}
                        {isStarter && builtInCount > 0 ? (
                          <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                            Code Default ({builtInCount} keys)
                          </span>
                        ) : null}
                        {lang.hasCustomFile ? (
                          <span className="rounded-full bg-[#0071e7]/10 px-2 py-0.5 text-[10px] font-bold text-[#0071e7] dark:text-[#4da3ff]">
                            {isStarter
                              ? `DB Overrides (${lang.uploadedKeyCount} keys)`
                              : `Saved Pack (${lang.uploadedKeyCount} keys)`}
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {lang.isEnabled ? 'Active on user site' : 'Hidden from user site'}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpenInlineEditor(lang)}
                      className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--ui-primary)]"
                    >
                      Edit Keys
                    </button>
                    {lang.hasCustomFile ? (
                      <button
                        type="button"
                        disabled={resettingCode === lang.code}
                        onClick={() => void handleResetToDefaults(lang)}
                        className="cursor-pointer rounded-full border border-amber-400/50 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-500/20 disabled:opacity-50 dark:text-amber-300"
                      >
                        {resettingCode === lang.code
                          ? 'Resetting...'
                          : confirmResetCode === lang.code
                            ? 'Confirm Reset?'
                            : 'Reset to Defaults'}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void handleDownloadPack(lang.code)}
                      className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
                    >
                      Download JSON
                    </button>
                    {lang.code !== 'en' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleDownloadMissingOnly(lang.code)}
                          className="cursor-pointer rounded-full border border-amber-400/50 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-500/20 dark:text-amber-300"
                        >
                          Missing Keys
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleEnabled(lang)}
                          className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                            lang.isEnabled
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {lang.isEnabled ? 'Enabled' : 'Disabled'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(lang)}
                          className="cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-500/10 dark:text-rose-400"
                        >
                          {confirmDeleteCode === lang.code ? 'Confirm Delete?' : 'Delete'}
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Inline Translation Key Editor Modal */}
      {editorLang ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editorLang.name} translations`}
          className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
        >
          <div className="pearl-card flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden bg-[var(--glass-bg-elevated)] shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  Edit Translations — {editorLang.name} ({editorLang.code.toUpperCase()})
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  {starterCodes.includes(editorLang.code.toLowerCase())
                    ? 'Only modified keys are stored in Postgres — all untouched keys stay auto-synced with deployed code.'
                    : 'Search and edit translated phrases below, then Save.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {editorLang.code !== 'en' ? (
                  <button
                    type="button"
                    disabled={editorAutoTranslating || editorLoading}
                    onClick={() => void handleAutoTranslateEditorMissing()}
                    className="cursor-pointer rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {editorAutoTranslating ? 'Translating...' : 'Auto-Translate Missing'}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setEditorLang(null)}
                  className="cursor-pointer rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3">
              <input
                type="search"
                value={editorQuery}
                onChange={(e) => {
                  setEditorQuery(e.target.value);
                  setEditorPage(1);
                }}
                placeholder="Search key name, English phrase, or translation..."
                className="h-9 min-w-[220px] flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--ui-primary)]"
              />
              <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 text-xs">
                {(['all', 'overrides', 'missing'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setEditorFilter(tab);
                      setEditorPage(1);
                    }}
                    className={`cursor-pointer rounded-full px-3 py-1 font-semibold capitalize ${
                      editorFilter === tab
                        ? 'bg-[var(--ui-solid-primary)] text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 divide-y divide-[var(--border-subtle)] overflow-y-auto px-5 py-2">
              {editorLoading ? (
                <div className="py-12 text-center text-xs text-[var(--text-secondary)]">
                  Loading keys...
                </div>
              ) : editorPagedKeys.length === 0 ? (
                <div className="py-12 text-center text-xs text-[var(--text-secondary)]">
                  No matching keys found.
                </div>
              ) : (
                editorPagedKeys.map((k) => {
                  const enRef = masterEn[k] ?? '';
                  const defVal = editorDefaults[k] ?? '';
                  const val = editorDraft[k] ?? '';
                  const isOverridden =
                    starterCodes.includes(editorLang.code.toLowerCase()) &&
                    val.trim() !== '' &&
                    val.trim() !== defVal.trim();
                  return (
                    <div key={k} className="grid grid-cols-1 items-start gap-2.5 py-3 md:grid-cols-12">
                      <div className="min-w-0 space-y-0.5 md:col-span-5">
                        <div className="flex items-center gap-1.5">
                          <span className="break-all font-mono text-[11px] font-bold text-[var(--ui-primary)]">
                            {k}
                          </span>
                          {isOverridden ? (
                            <span className="rounded-full bg-[#0071e7]/10 px-2 py-0.5 text-[10px] font-bold text-[#0071e7] dark:text-[#4da3ff]">
                              Custom
                            </span>
                          ) : null}
                        </div>
                        <div className="break-words text-xs text-[var(--text-secondary)]">
                          {enRef || '—'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 md:col-span-7">
                        <input
                          type="text"
                          value={val}
                          dir={editorLang.dir}
                          onChange={(e) =>
                            setEditorDraft((prev) => ({ ...prev, [k]: e.target.value }))
                          }
                          placeholder={defVal || enRef || k}
                          className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--ui-primary)]"
                        />
                        {isOverridden ? (
                          <button
                            type="button"
                            onClick={() =>
                              setEditorDraft((prev) => ({ ...prev, [k]: defVal }))
                            }
                            className="h-9 shrink-0 cursor-pointer rounded-full border border-[var(--border-subtle)] px-3 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          >
                            Revert
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-5 py-3 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={editorPage <= 1}
                  onClick={() => setEditorPage((p) => Math.max(1, p - 1))}
                  className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="font-mono text-[var(--text-secondary)]">
                  Page {editorPage} / {editorTotalPages} ({editorFilteredKeys.length} keys)
                </span>
                <button
                  type="button"
                  disabled={editorPage >= editorTotalPages}
                  onClick={() => setEditorPage((p) => Math.min(editorTotalPages, p + 1))}
                  className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Next
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditorLang(null)}
                  className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={editorSaving}
                  onClick={() => void handleSaveInlineOverrides()}
                  className="btn-sovereign px-5 py-2 font-bold disabled:opacity-50"
                >
                  {editorSaving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
