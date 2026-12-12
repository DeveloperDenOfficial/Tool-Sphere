'use client';

import { Badge, Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface SeoConfigState {
  siteTitleDefault: string;
  titleTemplate: string;
  metaDescription: string;
  canonicalDomain: string;
  ogImageUrl: string;
  twitterHandle: string;
  googleSiteVerification: string;
  bingSiteVerification: string;
  robotsAllowIndexing: boolean;
  robotsExtraDisallow: string;
  enableStructuredData: boolean;
}

const DEFAULT_SEO: SeoConfigState = {
  siteTitleDefault: 'Tool Sphere — Precision Online Utilities',
  titleTemplate: '%s · Tool Sphere',
  metaDescription:
    'Fast, private, browser-first developer, PDF, image, text, calculator, and SEO utilities.',
  canonicalDomain: 'https://toolsphere.app',
  ogImageUrl: '',
  twitterHandle: '@toolsphere',
  googleSiteVerification: '',
  bingSiteVerification: '',
  robotsAllowIndexing: true,
  robotsExtraDisallow: '/dashboard\n/auth\n/api/',
  enableStructuredData: true,
};

export function AdminSeoClient() {
  const [form, setForm] = useState<SeoConfigState>(DEFAULT_SEO);
  const [liveStats, setLiveStats] = useState<{ tools: number; categories: number; redirects: number }>({
    tools: 0,
    categories: 0,
    redirects: 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [seoRes, toolsRes, catsRes, redirRes] = await Promise.all([
        adminFetch<SeoConfigState>('/admin/settings/seo'),
        adminFetch<{ tools: Array<{ status: string }> }>('/admin/tools'),
        adminFetch<{ categories: Array<{ isActive: boolean }> }>('/admin/categories'),
        adminFetch<{ redirects: Array<{ isActive: boolean }> }>('/admin/redirects'),
      ]);
      setForm({ ...DEFAULT_SEO, ...seoRes });
      setLiveStats({
        tools: toolsRes.tools.filter((t) => t.status === 'LIVE').length,
        categories: catsRes.categories.filter((c) => c.isActive).length,
        redirects: redirRes.redirects.filter((r) => r.isActive).length,
      });
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        pushAdminToast('error', err instanceof Error ? err.message : 'Failed to load SEO settings.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await adminFetch<SeoConfigState>('/admin/settings/seo', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setForm(saved);
      pushAdminToast('success', 'SEO configuration published to live runtime.');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save SEO configuration.');
    } finally {
      setSaving(false);
    }
  }

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with an admin account to manage global SEO settings.
      </Notice>
    );
  }

  const extraDisallowLines = form.robotsExtraDisallow
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">SEO Manager</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Control global metadata, OpenGraph tags, search console verification, and robots.txt indexing rules live.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/cms">
            <Button type="button" size="sm" variant="secondary">Manage 301/302 Redirects</Button>
          </Link>
          <Button type="submit" size="sm" variant="primary" disabled={loading || saving}>
            {saving ? 'Publishing...' : 'Publish SEO Settings'}
          </Button>
        </div>
      </div>

      {/* Technical SEO Audit Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-hairline bg-surface p-4">
          <div className="text-xs text-ink-muted">Indexable Live Tools</div>
          <div className="mt-1 font-display text-2xl font-bold">{liveStats.tools}</div>
        </div>
        <div className="rounded-xl border border-hairline bg-surface p-4">
          <div className="text-xs text-ink-muted">Active Categories</div>
          <div className="mt-1 font-display text-2xl font-bold">{liveStats.categories}</div>
        </div>
        <div className="rounded-xl border border-hairline bg-surface p-4">
          <div className="text-xs text-ink-muted">Active Redirects</div>
          <div className="mt-1 font-display text-2xl font-bold">{liveStats.redirects}</div>
        </div>
        <div className="rounded-xl border border-hairline bg-surface p-4">
          <div className="text-xs text-ink-muted">Search Indexing</div>
          <div className="mt-1">
            <Badge tone={form.robotsAllowIndexing ? 'teal' : 'neutral'}>
              {form.robotsAllowIndexing ? 'INDEXABLE' : 'NOINDEX'}
            </Badge>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Global Meta & OpenGraph */}
        <section className="space-y-4 rounded-xl border border-hairline bg-surface p-5">
          <h2 className="font-display text-base font-bold">Global Meta &amp; Social (OG)</h2>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Default Site Title</span>
            <input
              type="text"
              required
              minLength={3}
              maxLength={80}
              value={form.siteTitleDefault}
              onChange={(e) => setForm({ ...form, siteTitleDefault: e.target.value })}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Page Title Template (use %s for page title)</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={60}
              value={form.titleTemplate}
              onChange={(e) => setForm({ ...form, titleTemplate: e.target.value })}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-sm outline-none focus:border-[#2563EB]"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">Default Meta Description</span>
              <span className="font-mono text-[11px] text-ink-muted">{form.metaDescription.length}/200</span>
            </div>
            <textarea
              rows={3}
              required
              minLength={10}
              maxLength={200}
              value={form.metaDescription}
              onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">Canonical Domain</span>
              <input
                type="url"
                required
                value={form.canonicalDomain}
                onChange={(e) => setForm({ ...form, canonicalDomain: e.target.value })}
                className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs outline-none focus:border-[#2563EB]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">Twitter / X Handle</span>
              <input
                type="text"
                value={form.twitterHandle}
                onChange={(e) => setForm({ ...form, twitterHandle: e.target.value })}
                placeholder="@toolsphere"
                className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs outline-none focus:border-[#2563EB]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Default OpenGraph Image URL (optional)</span>
            <input
              type="text"
              value={form.ogImageUrl}
              onChange={(e) => setForm({ ...form, ogImageUrl: e.target.value })}
              placeholder="https://toolsphere.app/og-cover.png"
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs outline-none focus:border-[#2563EB]"
            />
          </label>
        </section>

        {/* Search Console & Robots.txt */}
        <section className="space-y-4 rounded-xl border border-hairline bg-surface p-5">
          <h2 className="font-display text-base font-bold">Search Verification &amp; Technical Indexing</h2>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Google Search Console Verification Code</span>
            <input
              type="text"
              value={form.googleSiteVerification}
              onChange={(e) => setForm({ ...form, googleSiteVerification: e.target.value })}
              placeholder="google-site-verification token"
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs outline-none focus:border-[#2563EB]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Bing Webmaster Verification Code</span>
            <input
              type="text"
              value={form.bingSiteVerification}
              onChange={(e) => setForm({ ...form, bingSiteVerification: e.target.value })}
              placeholder="msvalidate.01 token"
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs outline-none focus:border-[#2563EB]"
            />
          </label>

          <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.robotsAllowIndexing}
                onChange={(e) => setForm({ ...form, robotsAllowIndexing: e.target.checked })}
              />
              <span>Allow Search Engine Indexing (robots.txt)</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.enableStructuredData}
                onChange={(e) => setForm({ ...form, enableStructuredData: e.target.checked })}
              />
              <span>Enable JSON-LD Structured Data</span>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Disallowed Paths (one per line)</span>
            <textarea
              rows={3}
              value={form.robotsExtraDisallow}
              onChange={(e) => setForm({ ...form, robotsExtraDisallow: e.target.value })}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs outline-none focus:border-[#2563EB]"
            />
          </label>

          <div className="rounded-lg border border-hairline bg-inset p-3 font-mono text-[11px] text-ink-muted">
            <div className="mb-1 font-semibold text-ink-primary">Live robots.txt Preview:</div>
            <pre className="whitespace-pre-wrap">
              {form.robotsAllowIndexing
                ? `User-agent: *\nAllow: /\n${extraDisallowLines.map((p) => `Disallow: ${p}`).join('\n')}\nSitemap: ${form.canonicalDomain.replace(/\/$/, '')}/sitemap.xml`
                : `User-agent: *\nDisallow: /`}
            </pre>
          </div>
        </section>
      </div>
    </form>
  );
}
