'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar, usePagination } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminConfirmModal } from './AdminConfirmModal';
import { pushAdminToast } from './AdminToastHost';

interface CmsPageRow {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly status: string;
  readonly updatedAt: string;
}

interface RedirectRow {
  readonly id: string;
  readonly fromPath: string;
  readonly toPath: string;
  readonly statusCode: number;
}

interface CmsRevisionRow {
  readonly id: string;
  readonly title: string;
  readonly bodyMd: string;
  readonly status: string;
  readonly createdAt: string;
}

interface BrandingConfig {
  brandName: string;
  tagline: string;
  logoMarkText: string;
  logoUrl: string;
  faviconUrl: string;
  accentHex: string;
  footerNote: string;
  showPricingLink: boolean;
  showDashboardLink: boolean;
}

interface BrandingState {
  draft: BrandingConfig;
  published: BrandingConfig;
  previousPublished: BrandingConfig | null;
}

export function AdminCmsClient() {
  const [pages, setPages] = useState<CmsPageRow[]>([]);
  const [redirects, setRedirects] = useState<RedirectRow[]>([]);
  const [brandingState, setBrandingState] = useState<BrandingState | null>(null);
  const [branding, setBranding] = useState<BrandingConfig | null>(null);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [savingBrand, setSavingBrand] = useState(false);
  const [revPage, setRevPage] = useState<CmsPageRow | null>(null);
  const [revisions, setRevisions] = useState<CmsRevisionRow[]>([]);
  const [revBusy, setRevBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);

  const [newSlug, setNewSlug] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');

  const [fromPath, setFromPath] = useState('');
  const [toPath, setToPath] = useState('');
  const [statusCode, setStatusCode] = useState<'301' | '302'>('301');
  const pagePager = usePagination(pages, ADMIN_MAX_PAGE_SIZE);
  const redirectPager = usePagination(redirects, ADMIN_MAX_PAGE_SIZE);
  const [confirmState, setConfirmState] = useState<{ title: string; description: string; action: () => Promise<void> } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const [pRes, rRes, bRes] = await Promise.all([
        adminFetch<{ pages: CmsPageRow[] }>('/admin/cms/pages'),
        adminFetch<{ redirects: RedirectRow[] }>('/admin/redirects'),
        adminFetch<BrandingState>('/admin/settings/branding').catch(() => null),
      ]);
      setPages(pRes.pages);
      setRedirects(rRes.redirects);
      if (bRes) {
        setBrandingState(bRes);
        setBranding(bRes.draft);
      }
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load CMS data.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreatePage(e: React.FormEvent) {
    e.preventDefault();
    try {
      await adminFetch('/admin/cms/pages', {
        method: 'POST',
        body: JSON.stringify({ slug: newSlug, title: newTitle, bodyMd: newBody, status: 'DRAFT' }),
      });
      setNewSlug('');
      setNewTitle('');
      setNewBody('');
      pushAdminToast('success', 'Draft CMS page created.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create CMS page.');
    }
  }

  async function openRevisions(page: CmsPageRow) {
    setRevPage(page);
    setRevBusy(true);
    try {
      const res = await adminFetch<{ revisions: CmsRevisionRow[] }>(`/admin/cms/pages/${page.id}/revisions`);
      setRevisions(res.revisions);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to load revisions.');
    } finally {
      setRevBusy(false);
    }
  }

  async function handleRollback(pageId: string, revisionId: string) {
    setRevBusy(true);
    try {
      await adminFetch(`/admin/cms/pages/${pageId}/rollback/${revisionId}`, { method: 'POST' });
      pushAdminToast('success', 'CMS page rolled back to selected revision.');
      setRevPage(null);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Rollback failed.');
    } finally {
      setRevBusy(false);
    }
  }

  async function handleSaveBrandingDraft() {
    if (!branding) return;
    setSavingBrand(true);
    try {
      const saved = await adminFetch<BrandingState>('/admin/settings/branding/draft', {
        method: 'PUT',
        body: JSON.stringify(branding),
      });
      setBrandingState(saved);
      setBranding(saved.draft);
      pushAdminToast('success', 'Branding draft saved (live site unchanged until published).');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save branding draft.');
    } finally {
      setSavingBrand(false);
    }
  }

  async function handleSaveBranding(e: React.FormEvent) {
    e.preventDefault();
    if (!branding) return;
    setSavingBrand(true);
    try {
      await adminFetch<BrandingState>('/admin/settings/branding/draft', {
        method: 'PUT',
        body: JSON.stringify(branding),
      });
      const published = await adminFetch<BrandingState>('/admin/settings/branding/publish', {
        method: 'POST',
      });
      setBrandingState(published);
      setBranding(published.draft);
      pushAdminToast('success', 'Branding Studio settings published live.');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to publish branding.');
    } finally {
      setSavingBrand(false);
    }
  }

  async function handleRollbackBranding() {
    setSavingBrand(true);
    try {
      const rolled = await adminFetch<BrandingState>('/admin/settings/branding/rollback', {
        method: 'POST',
      });
      setBrandingState(rolled);
      setBranding(rolled.draft);
      pushAdminToast('success', 'Branding rolled back to previous published version.');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to roll back branding.');
    } finally {
      setSavingBrand(false);
    }
  }

  async function togglePageStatus(page: CmsPageRow) {
    const next = page.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    try {
      await adminFetch(`/admin/cms/pages/${page.id}`, { method: 'PATCH', body: JSON.stringify({ status: next }) });
      pushAdminToast('success', `Page "${page.title}" marked ${next}.`);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update page.');
    }
  }

  function deletePage(p: CmsPageRow) {
    setConfirmState({
      title: `Delete CMS page "/${p.slug}"?`,
      description: 'This permanently removes the page from the CMS and public site.',
      action: async () => {
        await adminFetch(`/admin/cms/pages/${p.id}`, { method: 'DELETE' });
        pushAdminToast('success', `Deleted "/${p.slug}".`);
        await load();
      },
    });
  }

  async function handleCreateRedirect(e: React.FormEvent) {
    e.preventDefault();
    try {
      await adminFetch('/admin/redirects', {
        method: 'POST',
        body: JSON.stringify({ fromPath, toPath, statusCode }),
      });
      setFromPath('');
      setToPath('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create redirect.');
    }
  }

  function deleteRedirect(r: RedirectRow) {
    setConfirmState({
      title: `Delete redirect "${r.fromPath}"?`,
      description: `Visitors to ${r.fromPath} will no longer redirect to ${r.toPath}.`,
      action: async () => {
        await adminFetch(`/admin/redirects/${r.id}`, { method: 'DELETE' });
        pushAdminToast('success', `Redirect "${r.fromPath}" removed.`);
        await load();
      },
    });
  }

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with an admin account to manage CMS pages and redirects.
      </Notice>
    );
  }

  return (
    <div className="space-y-8">
      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">CMS Pages</h2>
        <form onSubmit={handleCreatePage} className="grid grid-cols-1 gap-2 rounded-xl border border-hairline bg-surface p-4 sm:grid-cols-3">
          <input
            required
            placeholder="slug (e.g. about-us)"
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            className="rounded-md border border-hairline bg-inset px-3 py-1.5 font-mono text-xs"
          />
          <input
            required
            placeholder="Page title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="rounded-md border border-hairline bg-inset px-3 py-1.5 text-sm"
          />
          <Button variant="primary" size="sm" type="submit">
            Create Draft Page
          </Button>
          <textarea
            placeholder="Markdown content..."
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            rows={2}
            className="rounded-md border border-hairline bg-inset px-3 py-1.5 font-mono text-xs sm:col-span-3"
          />
        </form>

        <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-2.5">Slug</th>
                <th className="px-4 py-2.5">Title</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} className="px-4 py-5 text-center font-mono text-xs text-ink-muted">Loading...</td></tr>
              ) : pages.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-5 text-center text-xs text-ink-muted">No CMS pages yet.</td></tr>
              ) : (
                pagePager.pageItems.map((p) => (
                  <tr key={p.id} className="border-b border-hairline last:border-none">
                    <td className="px-4 py-2.5 font-mono text-xs">/{p.slug}</td>
                    <td className="px-4 py-2.5 font-medium">{p.title}</td>
                    <td className="px-4 py-2.5"><Badge tone={p.status === 'PUBLISHED' ? 'teal' : 'neutral'}>{p.status}</Badge></td>
                    <td className="flex flex-wrap gap-2 px-4 py-2.5">
                      <Button size="sm" onClick={() => void togglePageStatus(p)}>
                        {p.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => void openRevisions(p)}>
                        Revisions
                      </Button>
                      <Button size="sm" onClick={() => deletePage(p)}>
                        Delete
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <PaginationBar
            page={pagePager.page}
            pageSize={pagePager.pageSize}
            totalCount={pagePager.totalCount}
            loading={loading}
            onPageChange={pagePager.setPage}
          />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">301 / 302 URL Redirects</h2>
        <form onSubmit={handleCreateRedirect} className="grid grid-cols-1 gap-2 rounded-xl border border-hairline bg-surface p-4 sm:grid-cols-4">
          <input
            required
            placeholder="/old-path"
            value={fromPath}
            onChange={(e) => setFromPath(e.target.value)}
            className="rounded-md border border-hairline bg-inset px-3 py-1.5 font-mono text-xs"
          />
          <input
            required
            placeholder="/new-path"
            value={toPath}
            onChange={(e) => setToPath(e.target.value)}
            className="rounded-md border border-hairline bg-inset px-3 py-1.5 font-mono text-xs"
          />
          <select value={statusCode} onChange={(e) => setStatusCode(e.target.value as '301' | '302')} className="rounded-md border border-hairline bg-inset px-3 py-1.5 font-mono text-xs">
            <option value="301">301 Permanent</option>
            <option value="302">302 Temporary</option>
          </select>
          <Button variant="primary" size="sm" type="submit">
            Add Redirect
          </Button>
        </form>

        <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-2.5">From</th>
                <th className="px-4 py-2.5">To</th>
                <th className="px-4 py-2.5">Code</th>
                <th className="px-4 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody>
              {redirects.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-5 text-center text-xs text-ink-muted">No redirects configured.</td></tr>
              ) : (
                redirectPager.pageItems.map((r) => (
                  <tr key={r.id} className="border-b border-hairline last:border-none">
                    <td className="px-4 py-2.5 font-mono text-xs">{r.fromPath}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{r.toPath}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{r.statusCode}</td>
                    <td className="px-4 py-2.5"><Button size="sm" onClick={() => deleteRedirect(r)}>Delete</Button></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <PaginationBar
            page={redirectPager.page}
            pageSize={redirectPager.pageSize}
            totalCount={redirectPager.totalCount}
            loading={loading}
            onPageChange={redirectPager.setPage}
          />
        </div>
      </section>

      {revPage ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="CMS page revisions"
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !revBusy) setRevPage(null);
          }}
        >
          <div className="w-full max-w-lg space-y-3 rounded-2xl border border-hairline bg-surface p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <div>
                <h3 className="font-display text-base font-bold">Revision History · /{revPage.slug}</h3>
                <p className="text-xs text-ink-muted">Restore any previous snapshot of this CMS page.</p>
              </div>
              <button type="button" onClick={() => setRevPage(null)} className="cursor-pointer text-ink-muted">✕</button>
            </div>
            {revBusy ? (
              <p className="py-4 text-center font-mono text-xs text-ink-muted">Loading revisions...</p>
            ) : revisions.length === 0 ? (
              <p className="py-4 text-center text-xs text-ink-muted">No previous revisions yet. Edit or publish to create snapshots.</p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto">
                {revisions.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg border border-hairline bg-inset px-3 py-2 text-xs">
                    <div>
                      <div className="font-semibold text-ink-primary">{r.title}</div>
                      <div className="font-mono text-[10px] text-ink-muted">
                        {r.status} · {new Date(r.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <Button size="sm" onClick={() => void handleRollback(revPage.id, r.id)} disabled={revBusy}>
                      Rollback
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      <div className="rounded-xl border border-hairline bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold">Branding Studio &amp; Responsive Preview</h2>
            <p className="text-xs text-ink-muted">Manage brand mark, accent color, header navigation links, and footer copy.</p>
          </div>
          <div className="flex gap-1.5">
            {(['desktop', 'tablet', 'mobile'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPreviewMode(m)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold capitalize ${
                  previewMode === m ? 'bg-[#2563EB] text-white' : 'bg-inset text-ink-muted'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {branding ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form onSubmit={handleSaveBranding} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-ink-muted">Brand Name</span>
                  <input type="text" required value={branding.brandName} onChange={(e) => setBranding({ ...branding, brandName: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-ink-muted">Logo Mark (1-4 chars)</span>
                  <input type="text" maxLength={4} required value={branding.logoMarkText} onChange={(e) => setBranding({ ...branding, logoMarkText: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 font-mono text-sm" />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-ink-muted">Tagline</span>
                  <input type="text" value={branding.tagline} onChange={(e) => setBranding({ ...branding, tagline: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-ink-muted">Accent Hex</span>
                  <input type="text" pattern="^#[0-9a-fA-F]{6}$" required value={branding.accentHex} onChange={(e) => setBranding({ ...branding, accentHex: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 font-mono text-sm" />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-semibold text-ink-muted">Footer Note</span>
                <input type="text" value={branding.footerNote} onChange={(e) => setBranding({ ...branding, footerNote: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 text-sm" />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-ink-muted">Logo Image URL (optional)</span>
                  <input type="url" placeholder="https://..." value={branding.logoUrl} onChange={(e) => setBranding({ ...branding, logoUrl: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 font-mono text-xs" />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-ink-muted">Favicon URL (optional)</span>
                  <input type="url" placeholder="https://..." value={branding.faviconUrl} onChange={(e) => setBranding({ ...branding, faviconUrl: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 font-mono text-xs" />
                </label>
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={branding.showPricingLink} onChange={(e) => setBranding({ ...branding, showPricingLink: e.target.checked })} />
                  <span>Show Pricing Nav Link</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={branding.showDashboardLink} onChange={(e) => setBranding({ ...branding, showDashboardLink: e.target.checked })} />
                  <span>Show Dashboard Nav Link</span>
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" type="button" onClick={() => void handleSaveBrandingDraft()} disabled={savingBrand}>
                  Save Draft
                </Button>
                <Button size="sm" variant="primary" type="submit" disabled={savingBrand}>
                  {savingBrand ? 'Publishing...' : 'Publish Branding'}
                </Button>
                {brandingState?.previousPublished ? (
                  <Button size="sm" type="button" onClick={() => void handleRollbackBranding()} disabled={savingBrand}>
                    Rollback
                  </Button>
                ) : null}
              </div>
            </form>

            <div className="flex justify-center rounded-xl border border-hairline bg-inset p-4">
              <div
                className="overflow-hidden rounded-lg border border-hairline bg-surface shadow-sm transition-all"
                style={{
                  width: previewMode === 'mobile' ? '320px' : previewMode === 'tablet' ? '540px' : '100%',
                }}
              >
                <div className="flex items-center justify-between border-b border-hairline px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="grid h-7 w-7 place-items-center rounded-md font-mono text-[11px] font-bold text-white"
                      style={{ backgroundColor: branding.accentHex }}
                    >
                      {branding.logoMarkText}
                    </span>
                    <span className="font-display text-sm font-bold">{branding.brandName}</span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-ink-muted">
                    <span>Tools</span>
                    {branding.showPricingLink ? <span>Pricing</span> : null}
                    {branding.showDashboardLink ? <span>Dashboard</span> : null}
                  </div>
                </div>
                <div className="p-4 text-center">
                  <div className="text-xs font-semibold text-ink-primary">{branding.tagline}</div>
                  <div className="mt-2 border-t border-hairline pt-2 text-[11px] text-ink-muted">{branding.footerNote}</div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <AdminConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel="Delete"
        busy={confirmBusy}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          if (!confirmState) return;
          setConfirmBusy(true);
          void confirmState
            .action()
            .catch((err) => pushAdminToast('error', err instanceof Error ? err.message : 'Action failed.'))
            .finally(() => {
              setConfirmBusy(false);
              setConfirmState(null);
            });
        }}
      />
    </div>
  );
}
