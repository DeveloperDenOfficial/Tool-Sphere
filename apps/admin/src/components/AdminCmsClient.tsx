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

export function AdminCmsClient() {
  const [pages, setPages] = useState<CmsPageRow[]>([]);
  const [redirects, setRedirects] = useState<RedirectRow[]>([]);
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
      const [pRes, rRes] = await Promise.all([
        adminFetch<{ pages: CmsPageRow[] }>('/admin/cms/pages'),
        adminFetch<{ redirects: RedirectRow[] }>('/admin/redirects'),
      ]);
      setPages(pRes.pages);
      setRedirects(rRes.redirects);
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
                    <td className="flex gap-2 px-4 py-2.5">
                      <Button size="sm" onClick={() => void togglePageStatus(p)}>
                        {p.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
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
