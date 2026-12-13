'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminHubTabs, SEO_HUB_TABS } from '../AdminHubTabs';
import { pushAdminToast } from '../AdminToastHost';

interface IntegrationRow {
  provider: string;
  displayName: string;
  isConnected: boolean;
  propertyKey: string | null;
  status: string;
  lastSyncAt: string | null;
  hasSecret: boolean;
}

const PROVIDERS = [
  { key: 'GSC', name: 'Google Search Console' },
  { key: 'GA4', name: 'Google Analytics 4' },
  { key: 'BING', name: 'Bing Webmaster Tools' },
  { key: 'INDEXNOW', name: 'IndexNow' },
];

export function SeoIntegrationsClient() {
  const [rows, setRows] = useState<IntegrationRow[]>([]);
  const [provider, setProvider] = useState('GSC');
  const [propertyKey, setPropertyKey] = useState('');
  const [credentialSecret, setCredentialSecret] = useState('');
  const [inspectUrl, setInspectUrl] = useState('https://toolsphere.app/');
  const [sitemapUrl, setSitemapUrl] = useState('https://toolsphere.app/sitemap.xml');
  const [indexNowUrls, setIndexNowUrls] = useState('https://toolsphere.app/tools');

  const load = useCallback(async () => {
    const data = await adminFetch<IntegrationRow[]>('/admin/seo/integrations');
    setRows(data);
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load integrations'),
    );
  }, [load]);

  const byKey = new Map(rows.map((r) => [r.provider, r]));

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/admin/seo/integrations/connect', {
        method: 'POST',
        body: JSON.stringify({
          provider,
          propertyKey: propertyKey.trim() || null,
          credentialSecret: credentialSecret.trim() || null,
        }),
      });
      setCredentialSecret('');
      pushAdminToast('success', `${provider} connected`);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Connect failed');
    }
  };

  const handleSync = async (prov: string) => {
    try {
      const res = await adminFetch<{ note: string }>(`/admin/seo/integrations/${prov}/sync`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      pushAdminToast('success', res.note);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Sync failed');
    }
  };

  const handleDisconnect = async (prov: string) => {
    try {
      await adminFetch(`/admin/seo/integrations/${prov}/disconnect`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      pushAdminToast('success', `${prov} disconnected`);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Disconnect failed');
    }
  };

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={SEO_HUB_TABS} ariaLabel="SEO & Search Growth sections" />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {PROVIDERS.map((p) => {
          const row = byKey.get(p.key);
          return (
            <div
              key={p.key}
              className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 space-y-3"
            >
              <div>
                <h2 className="text-sm font-bold text-[var(--fg)]">{p.name}</h2>
                <div className="text-[11px] font-semibold mt-1 text-[var(--fg-muted)]">
                  Status:{' '}
                  <span className={row?.isConnected ? 'text-emerald-700 dark:text-emerald-400' : 'text-[var(--fg-muted)]'}>
                    {row?.status ?? 'DISCONNECTED'}
                  </span>
                </div>
                {row?.propertyKey ? (
                  <div className="text-[11px] font-mono text-[var(--fg-muted)] truncate">
                    {row.propertyKey}
                  </div>
                ) : null}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleSync(p.key)}
                  disabled={!row?.isConnected}
                  className="rounded-lg bg-[var(--primary)] px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-40"
                >
                  Sync
                </button>
                <button
                  type="button"
                  onClick={() => void handleDisconnect(p.key)}
                  disabled={!row?.isConnected}
                  className="rounded-lg bg-rose-500/10 px-3 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-400 disabled:opacity-40"
                >
                  Disconnect
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={(e) => void handleConnect(e)}
        className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <h2 className="text-sm font-bold text-[var(--fg)]">Connect / Update Provider Credentials</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          >
            {PROVIDERS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            value={propertyKey}
            onChange={(e) => setPropertyKey(e.target.value)}
            placeholder="Property key / Site URL"
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <input
            type="password"
            value={credentialSecret}
            onChange={(e) => setCredentialSecret(e.target.value)}
            placeholder="API key / credential secret"
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-[var(--primary)] px-5 py-2.5 text-xs font-semibold text-white"
        >
          Save &amp; Connect Provider
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[var(--fg)]">GSC URL Inspection</h3>
          <input
            value={inspectUrl}
            onChange={(e) => setInspectUrl(e.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <button
            type="button"
            onClick={async () => {
              const res = await adminFetch<{ message: string }>(
                '/admin/seo/integrations/gsc/inspect-url',
                { method: 'POST', body: JSON.stringify({ url: inspectUrl }) },
              );
              pushAdminToast('info', res.message);
            }}
            className="rounded-xl bg-[var(--primary)] px-3.5 py-2 text-xs font-semibold text-white"
          >
            Inspect Index Status
          </button>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[var(--fg)]">Sitemap Submission</h3>
          <input
            value={sitemapUrl}
            onChange={(e) => setSitemapUrl(e.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <div className="flex gap-2">
            {(['GSC', 'BING'] as const).map((prov) => (
              <button
                key={prov}
                type="button"
                onClick={async () => {
                  const res = await adminFetch<{ message: string }>(
                    '/admin/seo/integrations/sitemap/submit',
                    { method: 'POST', body: JSON.stringify({ provider: prov, sitemapUrl }) },
                  );
                  pushAdminToast('success', res.message);
                }}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold text-[var(--fg)]"
              >
                Submit to {prov === 'GSC' ? 'Google' : 'Bing'}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 space-y-3">
          <h3 className="text-sm font-bold text-[var(--fg)]">IndexNow Instant URL Push</h3>
          <input
            value={indexNowUrls}
            onChange={(e) => setIndexNowUrls(e.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <button
            type="button"
            onClick={async () => {
              const urls = indexNowUrls
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
              const res = await adminFetch<{ message: string }>(
                '/admin/seo/integrations/indexnow/submit',
                { method: 'POST', body: JSON.stringify({ urls }) },
              );
              pushAdminToast('success', res.message);
            }}
            className="rounded-xl bg-[var(--primary)] px-3.5 py-2 text-xs font-semibold text-white"
          >
            Push URLs
          </button>
        </section>
      </div>
    </div>
  );
}
