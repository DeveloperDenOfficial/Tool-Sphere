'use client';

import { ADMIN_MAX_PAGE_SIZE, PaginationBar } from '@toolsphere/ui';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface LanguagePackRow {
  id: string;
  code: string;
  name: string;
  nativeName: string;
  isDefault: boolean;
  isEnabled: boolean;
  direction: 'ltr' | 'rtl';
  entryCount: number;
}

interface TranslationEntryRow {
  id: string;
  key: string;
  value: string;
  updatedAt: string;
}

export function AdminLanguagesClient() {
  const [packs, setPacks] = useState<LanguagePackRow[]>([]);
  const [selectedCode, setSelectedCode] = useState<string>('');
  const [entries, setEntries] = useState<TranslationEntryRow[]>([]);
  const [entrySearch, setEntrySearch] = useState('');
  const [entryPage, setEntryPage] = useState(1);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [nativeName, setNativeName] = useState('');
  const [direction, setDirection] = useState<'ltr' | 'rtl'>('ltr');
  const [isDefault, setIsDefault] = useState(false);

  const [entryKey, setEntryKey] = useState('');
  const [entryVal, setEntryVal] = useState('');

  const loadPacks = useCallback(async () => {
    try {
      const res = await adminFetch<{ languages: LanguagePackRow[] }>('/admin/i18n-packs');
      const list = res.languages ?? [];
      setPacks(list);
      if (!selectedCode && list[0]) setSelectedCode(list[0].code);
    } catch (e) {
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load language packs');
    }
  }, [selectedCode]);

  const loadEntries = useCallback(async (locale: string) => {
    if (!locale) {
      setEntries([]);
      return;
    }
    try {
      const res = await adminFetch<{ entries: TranslationEntryRow[] }>(
        `/admin/i18n-packs/${encodeURIComponent(locale)}/entries`,
      );
      setEntries(res.entries ?? []);
      setEntryPage(1);
    } catch {
      setEntries([]);
    }
  }, []);

  useEffect(() => {
    void loadPacks();
  }, [loadPacks]);

  useEffect(() => {
    void loadEntries(selectedCode);
  }, [selectedCode, loadEntries]);

  const handleSavePack = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const clean = code.trim().toLowerCase();
      await adminFetch(`/admin/i18n-packs/${encodeURIComponent(clean)}`, {
        method: 'PUT',
        body: JSON.stringify({ name, nativeName, direction, isDefault, isEnabled: true }),
      });
      setCode('');
      setName('');
      setNativeName('');
      setIsDefault(false);
      pushAdminToast('success', `Saved language pack "${clean}"`);
      setSelectedCode(clean);
      await loadPacks();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save language pack');
    }
  };

  const handleToggle = async (pack: LanguagePackRow) => {
    try {
      await adminFetch(`/admin/i18n-packs/${encodeURIComponent(pack.code)}/toggle`, {
        method: 'PATCH',
        body: JSON.stringify({ isEnabled: !pack.isEnabled }),
      });
      pushAdminToast('success', `${pack.code} ${pack.isEnabled ? 'disabled' : 'enabled'}`);
      await loadPacks();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Toggle failed');
    }
  };

  const handleDeletePack = async (pack: LanguagePackRow) => {
    try {
      await adminFetch(`/admin/i18n-packs/${encodeURIComponent(pack.code)}`, { method: 'DELETE' });
      pushAdminToast('success', `Deleted ${pack.code}`);
      if (selectedCode === pack.code) setSelectedCode('');
      await loadPacks();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCode) return;
    try {
      await adminFetch(`/admin/i18n-packs/${encodeURIComponent(selectedCode)}/entries`, {
        method: 'PUT',
        body: JSON.stringify({ key: entryKey, value: entryVal }),
      });
      setEntryKey('');
      setEntryVal('');
      pushAdminToast('success', 'Translation entry saved');
      await Promise.all([loadEntries(selectedCode), loadPacks()]);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save entry');
    }
  };

  const filteredEntries = entries.filter(
    (e) =>
      !entrySearch.trim() ||
      e.key.toLowerCase().includes(entrySearch.trim().toLowerCase()) ||
      e.value.toLowerCase().includes(entrySearch.trim().toLowerCase()),
  );
  const entrySlice = filteredEntries.slice(
    (entryPage - 1) * ADMIN_MAX_PAGE_SIZE,
    entryPage * ADMIN_MAX_PAGE_SIZE,
  );

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => void handleSavePack(e)}
        className="rounded-2xl border border-hairline bg-surface p-5 grid grid-cols-1 md:grid-cols-6 gap-3 items-center"
      >
        <input
          required
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="en, es, hi, ar"
          className="rounded-xl border border-hairline bg-inset px-3 py-2 text-xs font-mono text-ink-primary"
        />
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="English"
          className="rounded-xl border border-hairline bg-inset px-3 py-2 text-xs text-ink-primary"
        />
        <input
          required
          value={nativeName}
          onChange={(e) => setNativeName(e.target.value)}
          placeholder="Native name"
          className="rounded-xl border border-hairline bg-inset px-3 py-2 text-xs text-ink-primary"
        />
        <select
          value={direction}
          onChange={(e) => setDirection(e.target.value === 'rtl' ? 'rtl' : 'ltr')}
          className="rounded-xl border border-hairline bg-inset px-3 py-2 text-xs text-ink-primary"
        >
          <option value="ltr">LTR</option>
          <option value="rtl">RTL</option>
        </select>
        <label className="inline-flex items-center gap-2 text-xs text-ink-primary">
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
          />
          Default
        </label>
        <button
          type="submit"
          className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white"
        >
          + Save Pack
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-4 rounded-2xl border border-hairline bg-surface p-5 space-y-2.5">
          <h2 className="text-sm font-bold text-ink-primary">Language Packs ({packs.length})</h2>
          {packs.length === 0 ? (
            <p className="py-4 text-xs text-ink-muted">No language packs configured yet.</p>
          ) : (
            packs.map((p) => (
              <div
                key={p.id}
                className={`rounded-xl border p-3 text-xs ${
                  selectedCode === p.code
                    ? 'border-[#2563EB] bg-inset'
                    : 'border-hairline bg-surface'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCode(p.code)}
                    className="text-left flex-1"
                  >
                    <div className="font-bold text-ink-primary">
                      {p.name} ({p.code}){p.isDefault ? ' â˜…' : ''}
                    </div>
                    <div className="text-[11px] text-ink-muted">
                      {p.nativeName} Â· {p.direction.toUpperCase()} Â· {p.entryCount} keys
                    </div>
                  </button>
                </div>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggle(p)}
                    className="rounded-lg border border-hairline bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink-primary"
                  >
                    {p.isEnabled ? 'Disable' : 'Enable'}
                  </button>
                  {!p.isDefault ? (
                    <button
                      type="button"
                      onClick={() => void handleDeletePack(p)}
                      className="rounded-lg bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-700 dark:text-rose-400"
                    >
                      Delete
                    </button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </section>

        <section className="lg:col-span-8 rounded-2xl border border-hairline bg-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink-primary">
              Translation Entries {selectedCode ? `â€” ${selectedCode.toUpperCase()}` : ''} ({filteredEntries.length})
            </h2>
            <input
              value={entrySearch}
              onChange={(e) => {
                setEntrySearch(e.target.value);
                setEntryPage(1);
              }}
              placeholder="Search key or valueâ€¦"
              className="rounded-xl border border-hairline bg-inset px-3 py-1.5 text-xs text-ink-primary"
            />
          </div>

          <form onSubmit={(e) => void handleSaveEntry(e)} className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              disabled={!selectedCode}
              value={entryKey}
              onChange={(e) => setEntryKey(e.target.value)}
              placeholder="hero.headline"
              className="rounded-xl border border-hairline bg-inset px-3 py-2 text-xs font-mono text-ink-primary"
            />
            <input
              required
              disabled={!selectedCode}
              value={entryVal}
              onChange={(e) => setEntryVal(e.target.value)}
              placeholder="Translated value"
              className="rounded-xl border border-hairline bg-inset px-3 py-2 text-xs text-ink-primary"
            />
            <button
              type="submit"
              disabled={!selectedCode}
              className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white disabled:opacity-40"
            >
              Save Translation
            </button>
          </form>

          <div className="space-y-2">
            {entrySlice.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-muted">
                {selectedCode ? 'No translation keys yet for this locale.' : 'Select or create a language pack.'}
              </p>
            ) : (
              entrySlice.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setEntryKey(entry.key);
                    setEntryVal(entry.value);
                  }}
                  className="w-full text-left flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-inset px-3.5 py-2 text-xs"
                >
                  <span className="font-mono font-semibold text-ink-primary">{entry.key}</span>
                  <span className="text-ink-muted truncate max-w-[360px]">{entry.value}</span>
                </button>
              ))
            )}
          </div>
          <PaginationBar
            page={entryPage}
            pageSize={ADMIN_MAX_PAGE_SIZE}
            totalCount={filteredEntries.length}
            onPageChange={setEntryPage}
          />
        </section>
      </div>
    </div>
  );
}
