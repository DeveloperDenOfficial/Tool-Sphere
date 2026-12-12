'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar } from '@toolsphere/ui';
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

interface ToolSeoRow {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly seoJson?: { metaTitle?: string; metaDescription?: string; noIndex?: boolean };
}

interface SeoAuditIssue {
  readonly type: 'ERROR' | 'WARN';
  readonly target: string;
  readonly message: string;
}

interface SeoAuditReport {
  readonly auditedAt: string;
  readonly liveTools: number;
  readonly activeCategories: number;
  readonly issueCount: number;
  readonly issues: readonly SeoAuditIssue[];
}

export function AdminSeoClient() {
  const [form, setForm] = useState<SeoConfigState>(DEFAULT_SEO);
  const [liveStats, setLiveStats] = useState<{ tools: number; categories: number; redirects: number }>({
    tools: 0,
    categories: 0,
    redirects: 0,
  });
  const [toolRows, setToolRows] = useState<ToolSeoRow[]>([]);
  const [toolTotal, setToolTotal] = useState(0);
  const [toolPage, setToolPage] = useState(1);
  const [editingTool, setEditingTool] = useState<{
    id: string;
    name: string;
    metaTitle: string;
    metaDescription: string;
    noIndex: boolean;
  } | null>(null);
  const [audit, setAudit] = useState<SeoAuditReport | null>(null);
  const [auditRuns, setAuditRuns] = useState<Array<{ id: string; liveTools: number; activeCategories: number; issueCount: number; createdAt: string }>>([]);
  const [auditing, setAuditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [seoRes, toolsRes, catsRes, redirRes, runsRes] = await Promise.all([
        adminFetch<SeoConfigState>('/admin/settings/seo'),
        adminFetch<{ tools: Array<ToolSeoRow & { status: string }>; total?: number }>(
          `/admin/tools?page=${toolPage}&pageSize=${ADMIN_MAX_PAGE_SIZE}&status=LIVE`,
        ),
        adminFetch<{ categories: Array<{ isActive: boolean }> }>('/admin/categories'),
        adminFetch<{ redirects: Array<{ isActive: boolean }> }>('/admin/redirects'),
        adminFetch<{ runs: Array<{ id: string; liveTools: number; activeCategories: number; issueCount: number; createdAt: string }> }>('/admin/seo/audit/runs?limit=10').catch(() => ({ runs: [] })),
      ]);
      setForm({ ...DEFAULT_SEO, ...seoRes });
      setToolRows(toolsRes.tools);
      setToolTotal(toolsRes.total ?? toolsRes.tools.length);
      setAuditRuns(runsRes.runs);
      setLiveStats({
        tools: toolsRes.total ?? toolsRes.tools.filter((t) => t.status === 'LIVE').length,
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
  }, [toolPage]);

  async function runAudit() {
    setAuditing(true);
    try {
      const rep = await adminFetch<SeoAuditReport>('/admin/seo/audit');
      setAudit(rep);
      const runsRes = await adminFetch<{ runs: Array<{ id: string; liveTools: number; activeCategories: number; issueCount: number; createdAt: string }> }>('/admin/seo/audit/runs?limit=10').catch(() => null);
      if (runsRes) setAuditRuns(runsRes.runs);
      pushAdminToast('success', `SEO audit complete: ${rep.issueCount} issue(s) found.`);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'SEO audit failed.');
    } finally {
      setAuditing(false);
    }
  }

  async function saveToolSeo(e: React.FormEvent) {
    e.preventDefault();
    if (!editingTool) return;
    setSaving(true);
    try {
      await adminFetch(`/admin/seo/tools/${editingTool.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          metaTitle: editingTool.metaTitle.trim(),
          metaDescription: editingTool.metaDescription.trim(),
          noIndex: editingTool.noIndex,
        }),
      });
      pushAdminToast('success', `Saved SEO override for ${editingTool.name}.`);
      setEditingTool(null);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save tool SEO.');
    } finally {
      setSaving(false);
    }
  }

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

      <section className="space-y-4 rounded-2xl border border-hairline bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-ink-primary">Per-Tool SEO Overrides &amp; Health Audit</h2>
            <p className="text-xs text-ink-muted">Customize individual tool meta titles, descriptions, and noIndex flags.</p>
          </div>
          <Button size="sm" variant="secondary" type="button" onClick={() => void runAudit()} disabled={auditing}>
            {auditing ? 'Auditing...' : 'Run SEO Audit'}
          </Button>
        </div>

        {audit ? (
          <div className="space-y-2 rounded-xl border border-hairline bg-inset p-3 text-xs">
            <div className="font-semibold">
              Audit Result: {audit.liveTools} live tools · {audit.activeCategories} active categories · {audit.issueCount} issue(s)
            </div>
            {audit.issues.slice(0, 10).map((iss, idx) => (
              <div key={`${iss.target}-${idx}`} className="flex items-center gap-2 font-mono text-[11px]">
                <Badge tone={iss.type === 'ERROR' ? 'signal' : 'neutral'}>{iss.type}</Badge>
                <span>{iss.target}</span>
                <span className="text-ink-muted">— {iss.message}</span>
              </div>
            ))}
          </div>
        ) : null}

        {editingTool ? (
          <div className="space-y-3 rounded-xl border border-hairline bg-inset p-4 text-xs">
            <div className="font-semibold text-ink-primary">Editing SEO Override: {editingTool.name}</div>
            <input
              type="text"
              placeholder="Custom Meta Title (leave blank for default)"
              value={editingTool.metaTitle}
              onChange={(e) => setEditingTool({ ...editingTool, metaTitle: e.target.value })}
              className="w-full rounded-md border border-hairline bg-surface px-3 py-1.5 text-xs"
            />
            <textarea
              rows={2}
              placeholder="Custom Meta Description"
              value={editingTool.metaDescription}
              onChange={(e) => setEditingTool({ ...editingTool, metaDescription: e.target.value })}
              className="w-full rounded-md border border-hairline bg-surface px-3 py-1.5 text-xs"
            />
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={editingTool.noIndex}
                onChange={(e) => setEditingTool({ ...editingTool, noIndex: e.target.checked })}
              />
              <span>Set noindex on this tool page</span>
            </label>
            <div className="flex gap-2">
              <Button size="sm" variant="primary" type="button" onClick={(e) => void saveToolSeo(e)} disabled={saving}>
                Save Override
              </Button>
              <Button size="sm" variant="secondary" type="button" onClick={() => setEditingTool(null)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}

        <div className="overflow-x-auto rounded-xl border border-hairline">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-hairline text-[11px] uppercase text-ink-muted">
                <th className="px-3 py-2">Tool</th>
                <th className="px-3 py-2">Custom Title</th>
                <th className="px-3 py-2">Robots</th>
                <th className="px-3 py-2 text-right">Edit</th>
              </tr>
            </thead>
            <tbody>
              {toolRows.map((t) => (
                <tr key={t.id} className="border-b border-hairline last:border-none">
                  <td className="px-3 py-2 font-semibold">{t.name} <span className="font-mono text-[10px] text-ink-muted">/tools/{t.slug}</span></td>
                  <td className="px-3 py-2 font-mono text-[11px] text-ink-muted">{t.seoJson?.metaTitle || 'Default'}</td>
                  <td className="px-3 py-2"><Badge tone={t.seoJson?.noIndex ? 'signal' : 'teal'}>{t.seoJson?.noIndex ? 'noindex' : 'index'}</Badge></td>
                  <td className="px-3 py-2 text-right">
                    <Button
                      size="sm"
                      variant="secondary"
                      type="button"
                      onClick={() =>
                        setEditingTool({
                          id: t.id,
                          name: t.name,
                          metaTitle: t.seoJson?.metaTitle ?? '',
                          metaDescription: t.seoJson?.metaDescription ?? '',
                          noIndex: Boolean(t.seoJson?.noIndex),
                        })
                      }
                    >
                      Override
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <PaginationBar page={toolPage} pageSize={ADMIN_MAX_PAGE_SIZE} totalCount={toolTotal} loading={loading} onPageChange={setToolPage} />
        </div>

        <div className="space-y-2 pt-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Recent Audit Runs ({auditRuns.length})</h3>
          {auditRuns.length === 0 ? (
            <p className="text-xs text-ink-muted">No persisted SEO audit runs yet. Click &ldquo;Run SEO Audit&rdquo; above.</p>
          ) : (
            <div className="space-y-1.5 text-xs">
              {auditRuns.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-hairline bg-inset px-3 py-2 font-mono">
                  <span>{new Date(r.createdAt).toLocaleString()}</span>
                  <span className="text-ink-muted">{r.liveTools} tools · {r.activeCategories} categories</span>
                  <Badge tone={r.issueCount > 0 ? 'signal' : 'teal'}>{r.issueCount} issues</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </form>
  );
}
