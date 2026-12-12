'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminHubTabs, SEO_HUB_TABS } from '../AdminHubTabs';
import { pushAdminToast } from '../AdminToastHost';

interface DiagCheck {
  id: string;
  label: string;
  status: string;
  detail: string;
}

export function SeoAiSearchClient() {
  const [llmsTxt, setLlmsTxt] = useState('');
  const [checks, setChecks] = useState<DiagCheck[]>([]);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const [aiApiKey, setAiApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [runningDiag, setRunningDiag] = useState(false);

  const load = useCallback(async () => {
    const [tech, report] = await Promise.all([
      adminFetch<{ llmsTxt: string }>('/admin/seo/technical'),
      adminFetch<{ checkedAt: string; checks: DiagCheck[] }>(
        '/admin/seo/advanced/ai-visibility/report',
      ),
    ]);
    setLlmsTxt(tech.llmsTxt ?? '');
    setChecks(report.checks ?? []);
    setCheckedAt(report.checkedAt ?? null);
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load AI search config'),
    );
  }, [load]);

  const handleSaveLlms = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await adminFetch('/admin/seo/technical', {
        method: 'PUT',
        body: JSON.stringify({ llmsTxt }),
      });
      pushAdminToast('success', '/llms.txt published');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save /llms.txt');
    } finally {
      setSaving(false);
    }
  };

  const handleRunDiagnostics = async () => {
    setRunningDiag(true);
    try {
      const res = await adminFetch<{ checkedAt: string; checks: DiagCheck[] }>(
        '/admin/seo/advanced/ai-diagnostics/run',
        { method: 'POST', body: JSON.stringify({}) },
      );
      setChecks(res.checks ?? []);
      setCheckedAt(res.checkedAt);
      pushAdminToast('success', 'AI crawler diagnostics completed');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Diagnostics failed');
    } finally {
      setRunningDiag(false);
    }
  };

  const handleConnectProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/admin/seo/advanced/connect', {
        method: 'POST',
        body: JSON.stringify({ provider: 'AI_VISIBILITY', credentialSecret: aiApiKey }),
      });
      setAiApiKey('');
      pushAdminToast('success', 'AI visibility provider connected');
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to connect provider');
    }
  };

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={SEO_HUB_TABS} ariaLabel="SEO & Search Growth sections" />

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[var(--fg)]">
              Live AI Crawler Accessibility Diagnostics
            </h2>
            {checkedAt ? (
              <p className="text-[11px] text-[var(--fg-muted)]">
                Last checked: {new Date(checkedAt).toLocaleString()}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            disabled={runningDiag}
            onClick={() => void handleRunDiagnostics()}
            className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {runningDiag ? 'Running…' : 'Run Diagnostics'}
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {checks.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--fg)]">{c.label}</span>
                <span className="text-[10px] font-bold uppercase text-[var(--primary)]">
                  {c.status}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-[var(--fg-muted)]">{c.detail}</div>
            </div>
          ))}
        </div>
      </section>

      <form
        onSubmit={(e) => void handleSaveLlms(e)}
        className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <h2 className="text-sm font-bold text-[var(--fg)]">Public /llms.txt Editor</h2>
        <textarea
          rows={10}
          value={llmsTxt}
          onChange={(e) => setLlmsTxt(e.target.value)}
          className="w-full font-mono rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--fg)]"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[var(--primary)] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Publish /llms.txt'}
        </button>
      </form>

      <form
        onSubmit={(e) => void handleConnectProvider(e)}
        className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3"
      >
        <h2 className="text-sm font-bold text-[var(--fg)]">
          Optional AI Visibility Provider (Third-Party Estimate)
        </h2>
        <div className="flex flex-wrap gap-2">
          <input
            type="password"
            value={aiApiKey}
            onChange={(e) => setAiApiKey(e.target.value)}
            placeholder="Provider API key"
            className="flex-1 min-w-[220px] rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <button
            type="submit"
            className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white"
          >
            Connect Optional Provider
          </button>
        </div>
      </form>
    </div>
  );
}
