'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminHubTabs, SEO_HUB_TABS } from '../AdminHubTabs';
import { pushAdminToast } from '../AdminToastHost';

const TEMPLATES: Record<string, string> = {
  Organization: JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Tool Sphere',
      url: 'https://toolsphere.app',
    },
    null,
    2,
  ),
  WebApplication: JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Tool Sphere Online Utilities',
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
    },
    null,
    2,
  ),
  FAQPage: JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [],
    },
    null,
    2,
  ),
};

interface RouteSchemaRow {
  id: string;
  routePattern: string;
  schemaTemplate: string | null;
  schemaJson: unknown;
}

export function SeoStructuredDataClient() {
  const [rows, setRows] = useState<RouteSchemaRow[]>([]);
  const [routePattern, setRoutePattern] = useState('/');
  const [template, setTemplate] = useState('Organization');
  const [jsonText, setJsonText] = useState(TEMPLATES.Organization ?? '{}');

  const load = useCallback(async () => {
    const data = await adminFetch<RouteSchemaRow[]>('/admin/seo/routes');
    setRows(data);
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load schemas'),
    );
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      pushAdminToast('error', 'Invalid JSON-LD syntax. Please fix before saving.');
      return;
    }
    try {
      await adminFetch('/admin/seo/routes', {
        method: 'POST',
        body: JSON.stringify({
          routePattern,
          schemaTemplate: template,
          schemaJson: parsed,
        }),
      });
      pushAdminToast('success', `Saved JSON-LD schema for ${routePattern}`);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save schema');
    }
  };

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={SEO_HUB_TABS} ariaLabel="SEO & Search Growth sections" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-2">
          <h2 className="text-sm font-bold text-[var(--fg)]">Route Schemas</h2>
          {rows.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)] py-4">No routes configured yet.</p>
          ) : (
            rows.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setRoutePattern(r.routePattern);
                  setTemplate(r.schemaTemplate || 'Organization');
                  setJsonText(
                    r.schemaJson
                      ? JSON.stringify(r.schemaJson, null, 2)
                      : TEMPLATES[r.schemaTemplate || 'Organization'] || '{}',
                  );
                }}
                className="w-full text-left rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
              >
                <div className="font-mono font-semibold text-[var(--fg)]">{r.routePattern}</div>
                <div className="text-[11px] text-[var(--fg-muted)]">
                  {r.schemaTemplate || 'No template'}
                </div>
              </button>
            ))
          )}
        </section>

        <form
          onSubmit={(e) => void handleSave(e)}
          className="lg:col-span-8 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4"
        >
          <h2 className="text-sm font-bold text-[var(--fg)]">JSON-LD Structured Data Editor</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              value={routePattern}
              onChange={(e) => setRoutePattern(e.target.value)}
              placeholder="/"
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
            />
            <select
              value={template}
              onChange={(e) => {
                const next = e.target.value;
                setTemplate(next);
                setJsonText(TEMPLATES[next] ?? '{}');
              }}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
            >
              {Object.keys(TEMPLATES).map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          <textarea
            rows={12}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            className="w-full font-mono rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--fg)]"
          />
          <button
            type="submit"
            className="rounded-xl bg-[var(--primary)] px-5 py-2.5 text-xs font-semibold text-white"
          >
            Save JSON-LD Schema
          </button>
        </form>
      </div>
    </div>
  );
}
