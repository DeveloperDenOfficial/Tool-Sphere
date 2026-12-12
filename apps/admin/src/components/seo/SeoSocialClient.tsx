'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminHubTabs, SEO_HUB_TABS } from '../AdminHubTabs';
import { pushAdminToast } from '../AdminToastHost';

interface SocialRouteRow {
  id: string;
  routePattern: string;
  ogTitle: string | null;
  ogDescription: string | null;
  ogImageUrl: string | null;
}

export function SeoSocialClient() {
  const [rows, setRows] = useState<SocialRouteRow[]>([]);
  const [routePattern, setRoutePattern] = useState('/');
  const [ogTitle, setOgTitle] = useState('Tool Sphere — Every tool you need. One place.');
  const [ogDescription, setOgDescription] = useState(
    'Fast, private, browser-first tools for PDFs, images, developers, and everyday tasks.',
  );
  const [ogImageUrl, setOgImageUrl] = useState('');

  const load = useCallback(async () => {
    const data = await adminFetch<SocialRouteRow[]>('/admin/seo/routes');
    setRows(data);
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load social cards'),
    );
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminFetch('/admin/seo/routes', {
        method: 'POST',
        body: JSON.stringify({
          routePattern,
          ogTitle: ogTitle.trim() || null,
          ogDescription: ogDescription.trim() || null,
          ogImageUrl: ogImageUrl.trim() || null,
        }),
      });
      pushAdminToast('success', `Saved social card for ${routePattern}`);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Save failed');
    }
  };

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={SEO_HUB_TABS} ariaLabel="SEO & Search Growth sections" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={(e) => void handleSave(e)}
          className="lg:col-span-7 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-[var(--fg)]">OpenGraph &amp; Social Card Editor</h2>
          <input
            required
            value={routePattern}
            onChange={(e) => setRoutePattern(e.target.value)}
            placeholder="/"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <input
            value={ogTitle}
            onChange={(e) => setOgTitle(e.target.value)}
            placeholder="OG Title"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <textarea
            rows={3}
            value={ogDescription}
            onChange={(e) => setOgDescription(e.target.value)}
            placeholder="OG Description"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <input
            value={ogImageUrl}
            onChange={(e) => setOgImageUrl(e.target.value)}
            placeholder="https://toolsphere.app/og-cover.png"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <button
            type="submit"
            className="rounded-xl bg-[var(--primary)] px-5 py-2.5 text-xs font-semibold text-white"
          >
            Save Social Card
          </button>
        </form>

        <section className="lg:col-span-5 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
          <h2 className="text-sm font-bold text-[var(--fg)]">Live Share Preview</h2>
          <div className="rounded-xl border border-[var(--border)] overflow-hidden bg-[var(--bg-subtle)]">
            {ogImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={ogImageUrl} alt="OG preview" className="w-full h-36 object-cover" />
            ) : (
              <div className="w-full h-36 flex items-center justify-center text-xs text-[var(--fg-muted)]">
                No OG Image Set
              </div>
            )}
            <div className="p-3 space-y-1">
              <div className="text-[10px] uppercase tracking-wider text-[var(--fg-muted)]">
                toolsphere.app{routePattern}
              </div>
              <div className="text-xs font-bold text-[var(--fg)] line-clamp-1">{ogTitle}</div>
              <div className="text-[11px] text-[var(--fg-muted)] line-clamp-2">
                {ogDescription}
              </div>
            </div>
          </div>
          {rows.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-2">
              {rows.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setRoutePattern(r.routePattern);
                    setOgTitle(r.ogTitle ?? '');
                    setOgDescription(r.ogDescription ?? '');
                    setOgImageUrl(r.ogImageUrl ?? '');
                  }}
                  className="rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-mono text-[var(--fg)]"
                >
                  {r.routePattern}
                </button>
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
