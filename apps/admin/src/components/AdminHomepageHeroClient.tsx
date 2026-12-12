'use client';

import { Badge, Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminConfirmModal } from './AdminConfirmModal';
import { pushAdminToast } from './AdminToastHost';

interface HomepageHeroConfig {
  headline: string;
  subheading: string;
  categoryInstruction: string;
  tagline: string;
  visible: boolean;
  layout: 'centered' | 'left';
  textAlign: 'center' | 'left';
  showCategoryCards: boolean;
  showRecentTools: boolean;
  ctaText: string;
  ctaHref: string;
}

interface AdminHeroResponse {
  draft: HomepageHeroConfig;
  published: HomepageHeroConfig;
  previousPublished: HomepageHeroConfig | null;
  defaults: HomepageHeroConfig;
  updatedAt: string | null;
}

const DESTINATION_OPTIONS = [
  { label: 'All Tools (/tools)', value: '/tools' },
  { label: 'PDF Tools (/category/pdf-document)', value: '/category/pdf-document' },
  { label: 'Image Tools (/category/image-photography)', value: '/category/image-photography' },
  { label: 'Developer Tools (/category/developer-programming)', value: '/category/developer-programming' },
  { label: 'Writing Tools (/category/writing-text-publishing)', value: '/category/writing-text-publishing' },
  { label: 'AI Tools (/category/ai-ml-automation)', value: '/category/ai-ml-automation' },
  { label: 'SEO Tools (/category/seo-search)', value: '/category/seo-search' },
  { label: 'Calculators (/category/math-science-engineering)', value: '/category/math-science-engineering' },
  { label: 'Productivity (/category/personal-productivity)', value: '/category/personal-productivity' },
  { label: 'Pricing (/pricing)', value: '/pricing' },
] as const;

export function AdminHomepageHeroClient() {
  const [form, setForm] = useState<HomepageHeroConfig | null>(null);
  const [published, setPublished] = useState<HomepageHeroConfig | null>(null);
  const [hasPrevious, setHasPrevious] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [unauth, setUnauth] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<'publish' | 'revert' | 'defaults' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const data = await adminFetch<AdminHeroResponse>('/admin/homepage-hero');
      setForm(data.draft);
      setPublished(data.published);
      setHasPrevious(Boolean(data.previousPublished));
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load homepage hero config.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const isDirtyVsPublished =
    form && published ? JSON.stringify(form) !== JSON.stringify(published) : false;

  async function saveDraft() {
    if (!form) return;
    setBusy(true);
    try {
      const data = await adminFetch<AdminHeroResponse>('/admin/homepage-hero/draft', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setForm(data.draft);
      setPublished(data.published);
      setHasPrevious(Boolean(data.previousPublished));
      pushAdminToast('success', 'Draft saved. Live homepage is unchanged until you publish.');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setBusy(false);
    }
  }

  async function runAction(kind: 'publish' | 'revert' | 'defaults') {
    setBusy(true);
    try {
      if (kind === 'publish' && form) {
        await adminFetch('/admin/homepage-hero/draft', {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      }
      const data = await adminFetch<AdminHeroResponse>(
        kind === 'publish'
          ? '/admin/homepage-hero/publish'
          : kind === 'revert'
            ? '/admin/homepage-hero/revert'
            : '/admin/homepage-hero/restore-defaults',
        { method: 'POST' },
      );
      setForm(data.draft);
      setPublished(data.published);
      setHasPrevious(Boolean(data.previousPublished));
      pushAdminToast(
        'success',
        kind === 'publish'
          ? 'Homepage hero published live!'
          : kind === 'revert'
            ? 'Reverted to previous published version.'
            : 'Defaults restored into draft. Click Publish to apply live.',
      );
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
      setConfirmAction(null);
    }
  }

  if (unauth) {
    return (
      <Notice
        tone="info"
        title="Sign in required"
        action={
          <Link href="/login">
            <Button size="sm" variant="primary">
              Sign In
            </Button>
          </Link>
        }
      >
        Sign in with an authorized admin account to edit and publish homepage hero content.
      </Notice>
    );
  }

  if (loading || !form) {
    return <div className="h-96 animate-pulse rounded-2xl border border-hairline bg-surface" />;
  }

  const update = <K extends keyof HomepageHeroConfig>(key: K, value: HomepageHeroConfig[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  return (
    <div className="space-y-6">
      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline bg-surface px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={isDirtyVsPublished ? 'signal' : 'teal'}>
            {isDirtyVsPublished ? 'Unpublished Draft Changes' : 'In Sync With Live'}
          </Badge>
          <Badge tone={form.visible ? 'teal' : 'neutral'}>
            {form.visible ? 'Hero Visible' : 'Hero Hidden'}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setConfirmAction('defaults')} disabled={busy}>
            Restore Defaults
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setConfirmAction('revert')} disabled={busy || !hasPrevious}>
            Revert Previous
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void saveDraft()} disabled={busy}>
            Save Draft
          </Button>
          <Button size="sm" variant="primary" onClick={() => setConfirmAction('publish')} disabled={busy}>
            Publish Live
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Form Controls */}
        <section className="space-y-4 rounded-2xl border border-hairline bg-surface p-5 xl:col-span-7">
          <h2 className="font-display text-base font-bold text-ink-primary">Hero Copy &amp; Layout Controls</h2>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Main Headline</span>
            <input
              type="text"
              maxLength={120}
              value={form.headline}
              onChange={(e) => update('headline', e.target.value)}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-[#2563EB]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Supporting Subheading</span>
            <textarea
              rows={3}
              maxLength={320}
              value={form.subheading}
              onChange={(e) => update('subheading', e.target.value)}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-[#2563EB]"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">Category Instruction</span>
              <input
                type="text"
                maxLength={180}
                value={form.categoryInstruction}
                onChange={(e) => update('categoryInstruction', e.target.value)}
                className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-[#2563EB]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">Brand Tagline</span>
              <input
                type="text"
                maxLength={80}
                value={form.tagline}
                onChange={(e) => update('tagline', e.target.value)}
                className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-[#2563EB]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">CTA Button Text</span>
              <input
                type="text"
                maxLength={40}
                value={form.ctaText}
                onChange={(e) => update('ctaText', e.target.value)}
                className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-[#2563EB]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">CTA Destination (Internal Only)</span>
              <select
                value={form.ctaHref}
                onChange={(e) => update('ctaHref', e.target.value)}
                className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-[#2563EB]"
              >
                {DESTINATION_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">Hero Layout</span>
              <select
                value={form.layout}
                onChange={(e) => update('layout', e.target.value as 'centered' | 'left')}
                className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-[#2563EB]"
              >
                <option value="centered">Deck Centered</option>
                <option value="left">Compact Left-Aligned</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">Text Alignment</span>
              <select
                value={form.textAlign}
                onChange={(e) => update('textAlign', e.target.value as 'center' | 'left')}
                className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-[#2563EB]"
              >
                <option value="center">Center</option>
                <option value="left">Left</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-xs font-semibold">
              <input type="checkbox" checked={form.visible} onChange={(e) => update('visible', e.target.checked)} />
              <span>Hero Visible</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-xs font-semibold">
              <input type="checkbox" checked={form.showCategoryCards} onChange={(e) => update('showCategoryCards', e.target.checked)} />
              <span>Show Category Deck</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-xs font-semibold">
              <input type="checkbox" checked={form.showRecentTools} onChange={(e) => update('showRecentTools', e.target.checked)} />
              <span>Show Recent Tools</span>
            </label>
          </div>
        </section>

        {/* Live Draft Preview */}
        <section className="space-y-3 xl:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-ink-primary">Live Draft Preview</h2>
            <span className="font-mono text-[11px] text-ink-muted">{form.layout} / {form.textAlign}</span>
          </div>

          <div className="rounded-2xl border border-hairline bg-surface p-6 shadow-xs">
            {!form.visible ? (
              <div className="py-16 text-center text-sm text-ink-muted">
                Hero section is currently hidden on the live homepage.
              </div>
            ) : (
              <div className={`space-y-3 ${form.textAlign === 'left' ? 'text-left' : 'text-center'}`}>
                <h3 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-ink-primary">
                  {form.headline || 'Every tool you need. One place.'}
                </h3>
                <p className="text-xs leading-relaxed text-ink-muted">
                  {form.subheading}
                </p>
                {form.categoryInstruction ? (
                  <p className="text-[11px] font-medium text-ink-muted/90">{form.categoryInstruction}</p>
                ) : null}
                {form.showCategoryCards ? (
                  <div className="grid grid-cols-3 gap-2 py-2">
                    <div className="h-14 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#EA580C]" />
                    <div className="h-14 rounded-xl bg-gradient-to-br from-[#0F172A] to-[#1D4ED8]" />
                    <div className="h-14 rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#9333EA]" />
                  </div>
                ) : null}
                <div className={`pt-1 ${form.textAlign === 'left' ? 'text-left' : 'text-center'}`}>
                  <span className="inline-flex items-center rounded-full bg-[#4F46E5] px-4 py-1.5 text-xs font-bold text-white">
                    {form.ctaText} →
                  </span>
                </div>
                {form.tagline ? (
                  <div className="pt-1 font-mono text-[10px] tracking-widest text-ink-muted uppercase">
                    {form.tagline}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </section>
      </div>

      <AdminConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction === 'publish'
            ? 'Publish hero changes live?'
            : confirmAction === 'revert'
              ? 'Revert to previous published version?'
              : 'Restore default hero content into draft?'
        }
        description={
          confirmAction === 'publish'
            ? 'Visitors on toolsphere.app will see the updated hero immediately without a redeploy.'
            : confirmAction === 'revert'
              ? 'This restores your last published hero configuration to the live site.'
              : 'This resets your draft fields to the default Tool Sphere copy. Live content stays untouched until you publish.'
        }
        confirmLabel={
          confirmAction === 'publish'
            ? 'Publish Now'
            : confirmAction === 'revert'
              ? 'Revert Live'
              : 'Restore Draft'
        }
        busy={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction) void runAction(confirmAction);
        }}
      />
    </div>
  );
}
