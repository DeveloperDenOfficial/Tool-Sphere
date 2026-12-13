'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminHubTabs, CMS_HUB_TABS } from '../AdminHubTabs';
import { pushAdminToast } from '../AdminToastHost';

type StudioTab = 'BRAND' | 'NAVIGATION' | 'HOMEPAGE' | 'ANNOUNCEMENTS' | 'SEO';

interface NavLinkItem {
  label: string;
  href: string;
  highlight?: boolean;
}

interface FooterColumnItem {
  title: string;
  links: Array<{ label: string; href: string }>;
}

interface SiteBrandingState {
  siteName: string;
  siteTagline: string;
  logoLightUrl: string;
  logoDarkUrl: string;
  faviconUrl: string;
  ogBannerUrl: string;
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  defaultThemeMode: 'LIGHT' | 'DARK' | 'SYSTEM';
  headerScripts: string;
  footerScripts: string;
  primaryColorHex: string;
  secondaryColorHex: string;
  darkBgColorHex: string;
  darkSurfaceColorHex: string;
  announcementBarActive: boolean;
  announcementBarText: string;
  announcementBarUrl: string;
  headerNavLinksJson: NavLinkItem[];
  footerColumnsJson: FooterColumnItem[];
  socialLinksJson: Record<string, string>;
  homepageSectionsJson: Record<string, unknown>;
  isMaintenanceMode: boolean;
}

const DEFAULT_STATE: SiteBrandingState = {
  siteName: 'Tool Sphere',
  siteTagline: 'Every tool you need. One place.',
  logoLightUrl: '',
  logoDarkUrl: '',
  faviconUrl: '',
  ogBannerUrl: '',
  metaTitle: '',
  metaDescription: '',
  metaKeywords: '',
  defaultThemeMode: 'SYSTEM',
  headerScripts: '',
  footerScripts: '',
  primaryColorHex: '#0071e7',
  secondaryColorHex: '#4F46E5',
  darkBgColorHex: '#0B0E14',
  darkSurfaceColorHex: '#151A23',
  announcementBarActive: false,
  announcementBarText: '',
  announcementBarUrl: '',
  headerNavLinksJson: [],
  footerColumnsJson: [],
  socialLinksJson: {},
  homepageSectionsJson: { showHowItWorks: true, showStatsRow: true },
  isMaintenanceMode: false,
};

const TABS: Array<{ id: StudioTab; label: string }> = [
  { id: 'BRAND', label: '1. Brand & Logos' },
  { id: 'NAVIGATION', label: '2. Header & Footer Menus' },
  { id: 'HOMEPAGE', label: '3. Homepage & Sections' },
  { id: 'ANNOUNCEMENTS', label: '4. Announcements' },
  { id: 'SEO', label: '5. SEO' },
];

function hydrate(raw: Record<string, unknown>): SiteBrandingState {
  return {
    siteName: String(raw.siteName ?? DEFAULT_STATE.siteName),
    siteTagline: String(raw.siteTagline ?? DEFAULT_STATE.siteTagline),
    logoLightUrl: String(raw.logoLightUrl ?? ''),
    logoDarkUrl: String(raw.logoDarkUrl ?? ''),
    faviconUrl: String(raw.faviconUrl ?? ''),
    ogBannerUrl: String(raw.ogBannerUrl ?? ''),
    metaTitle: String(raw.metaTitle ?? ''),
    metaDescription: String(raw.metaDescription ?? ''),
    metaKeywords: String(raw.metaKeywords ?? ''),
    defaultThemeMode:
      raw.defaultThemeMode === 'LIGHT' || raw.defaultThemeMode === 'DARK'
        ? raw.defaultThemeMode
        : 'SYSTEM',
    headerScripts: String(raw.headerScripts ?? ''),
    footerScripts: String(raw.footerScripts ?? ''),
    primaryColorHex: String(raw.primaryColorHex ?? DEFAULT_STATE.primaryColorHex),
    secondaryColorHex: String(raw.secondaryColorHex ?? DEFAULT_STATE.secondaryColorHex),
    darkBgColorHex: String(raw.darkBgColorHex ?? DEFAULT_STATE.darkBgColorHex),
    darkSurfaceColorHex: String(raw.darkSurfaceColorHex ?? DEFAULT_STATE.darkSurfaceColorHex),
    announcementBarActive: Boolean(raw.announcementBarActive),
    announcementBarText: String(raw.announcementBarText ?? ''),
    announcementBarUrl: String(raw.announcementBarUrl ?? ''),
    headerNavLinksJson: Array.isArray(raw.headerNavLinksJson)
      ? (raw.headerNavLinksJson as NavLinkItem[])
      : [],
    footerColumnsJson: Array.isArray(raw.footerColumnsJson)
      ? (raw.footerColumnsJson as FooterColumnItem[])
      : [],
    socialLinksJson:
      raw.socialLinksJson && typeof raw.socialLinksJson === 'object'
        ? (raw.socialLinksJson as Record<string, string>)
        : {},
    homepageSectionsJson:
      raw.homepageSectionsJson && typeof raw.homepageSectionsJson === 'object'
        ? (raw.homepageSectionsJson as Record<string, unknown>)
        : { showHowItWorks: true, showStatsRow: true },
    isMaintenanceMode: Boolean(raw.isMaintenanceMode),
  };
}

export function CmsBrandingStudioClient() {
  const [activeTab, setActiveTab] = useState<StudioTab>('BRAND');
  const [form, setForm] = useState<SiteBrandingState>(DEFAULT_STATE);
  const [hasDraft, setHasDraft] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const data = await adminFetch<Record<string, unknown>>('/admin/cms/site-branding');
    if (data.draftConfigJson && typeof data.draftConfigJson === 'object') {
      setForm(hydrate(data.draftConfigJson as Record<string, unknown>));
      setHasDraft(true);
    } else {
      setForm(hydrate(data));
      setHasDraft(false);
    }
  }, []);

  useEffect(() => {
    void load().catch((e) =>
      pushAdminToast('error', e instanceof Error ? e.message : 'Failed to load site branding'),
    );
  }, [load]);

  const toPayload = () => ({
    ...form,
    logoLightUrl: form.logoLightUrl.trim() || null,
    logoDarkUrl: form.logoDarkUrl.trim() || null,
    faviconUrl: form.faviconUrl.trim() || null,
    ogBannerUrl: form.ogBannerUrl.trim() || null,
    metaTitle: form.metaTitle.trim() || null,
    metaDescription: form.metaDescription.trim() || null,
    metaKeywords: form.metaKeywords.trim() || null,
    headerScripts: form.headerScripts || null,
    footerScripts: form.footerScripts || null,
    announcementBarUrl: form.announcementBarUrl.trim() || null,
  });

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      await adminFetch('/admin/cms/site-branding/draft', {
        method: 'PUT',
        body: JSON.stringify(toPayload()),
      });
      setHasDraft(true);
      pushAdminToast('success', 'Branding draft saved');
    } catch (e) {
      pushAdminToast('error', e instanceof Error ? e.message : 'Draft save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardDraft = async () => {
    setSaving(true);
    try {
      await adminFetch('/admin/cms/site-branding/draft/discard', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      pushAdminToast('info', 'Draft discarded; reverted to live published branding');
      await load();
    } catch (e) {
      pushAdminToast('error', e instanceof Error ? e.message : 'Discard failed');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setSaving(true);
    try {
      await adminFetch('/admin/cms/site-branding', {
        method: 'PUT',
        body: JSON.stringify(toPayload()),
      });
      setHasDraft(false);
      pushAdminToast('success', 'Branding published live');
    } catch (e) {
      pushAdminToast('error', e instanceof Error ? e.message : 'Publish failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={CMS_HUB_TABS} ariaLabel="CMS & Branding sections" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--fg)]">Branding &amp; Storefront Studio</h1>
          <p className="text-xs text-[var(--fg-muted)] mt-1">
            {hasDraft ? 'Unpublished draft changes active.' : 'In sync with live published branding.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasDraft ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDiscardDraft()}
              className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-400"
            >
              Discard Draft
            </button>
          ) : null}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveDraft()}
            className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--fg)]"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handlePublish()}
            className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Publishingâ€¦' : 'Publish Live'}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1.5">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-sm border border-[var(--border)]'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'BRAND' && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Site Name</span>
              <input
                value={form.siteName}
                onChange={(e) => setForm({ ...form, siteName: e.target.value })}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Site Tagline</span>
              <input
                value={form.siteTagline}
                onChange={(e) => setForm({ ...form, siteTagline: e.target.value })}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Logo URL (Light Mode)</span>
              <input
                value={form.logoLightUrl}
                onChange={(e) => setForm({ ...form, logoLightUrl: e.target.value })}
                placeholder="https://.../logo-light.svg"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Logo URL (Dark Mode)</span>
              <input
                value={form.logoDarkUrl}
                onChange={(e) => setForm({ ...form, logoDarkUrl: e.target.value })}
                placeholder="https://.../logo-dark.svg"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Favicon URL</span>
              <input
                value={form.faviconUrl}
                onChange={(e) => setForm({ ...form, faviconUrl: e.target.value })}
                placeholder="https://.../favicon.png"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Default Theme Mode</span>
              <select
                value={form.defaultThemeMode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    defaultThemeMode:
                      e.target.value === 'LIGHT' || e.target.value === 'DARK'
                        ? e.target.value
                        : 'SYSTEM',
                  })
                }
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
              >
                <option value="SYSTEM">System</option>
                <option value="LIGHT">Light</option>
                <option value="DARK">Dark</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {(
              [
                ['primaryColorHex', 'Primary Color'],
                ['secondaryColorHex', 'Secondary Color'],
                ['darkBgColorHex', 'Dark Background'],
                ['darkSurfaceColorHex', 'Dark Surface'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--fg-muted)]">{label}</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form[field]}
                    onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                    className="h-9 w-11 rounded border border-[var(--border)] bg-transparent"
                  />
                  <input
                    value={form[field]}
                    onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                    className="w-full font-mono rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-2 text-xs text-[var(--fg)]"
                  />
                </div>
              </label>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--fg)]">
            <input
              type="checkbox"
              checked={form.isMaintenanceMode}
              onChange={(e) => setForm({ ...form, isMaintenanceMode: e.target.checked })}
            />
            Enable maintenance mode banner across storefront
          </label>
        </section>
      )}

      {activeTab === 'NAVIGATION' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--fg)]">Header Navigation Links</h2>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    headerNavLinksJson: [
                      ...form.headerNavLinksJson,
                      { label: 'New Link', href: '/tools', highlight: false },
                    ],
                  })
                }
                className="text-xs font-semibold text-[var(--primary)] hover:underline"
              >
                + Add Link
              </button>
            </div>
            {form.headerNavLinksJson.map((link, idx) => (
              <div key={idx} className="flex flex-wrap items-center gap-2">
                <input
                  value={link.label}
                  onChange={(e) => {
                    const next = [...form.headerNavLinksJson];
                    next[idx] = { ...link, label: e.target.value };
                    setForm({ ...form, headerNavLinksJson: next });
                  }}
                  className="flex-1 min-w-[110px] rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--fg)]"
                />
                <input
                  value={link.href}
                  onChange={(e) => {
                    const next = [...form.headerNavLinksJson];
                    next[idx] = { ...link, href: e.target.value };
                    setForm({ ...form, headerNavLinksJson: next });
                  }}
                  className="flex-1 min-w-[120px] font-mono rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--fg)]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      headerNavLinksJson: form.headerNavLinksJson.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-xs font-semibold text-rose-700 dark:text-rose-400"
                >
                  Remove
                </button>
              </div>
            ))}
          </section>

          <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--fg)]">Footer Columns</h2>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    footerColumnsJson: [
                      ...form.footerColumnsJson,
                      { title: 'Column', links: [{ label: 'All Tools', href: '/tools' }] },
                    ],
                  })
                }
                className="text-xs font-semibold text-[var(--primary)] hover:underline"
              >
                + Add Column
              </button>
            </div>
            {form.footerColumnsJson.map((col, ci) => (
              <div
                key={ci}
                className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    value={col.title}
                    onChange={(e) => {
                      const next = [...form.footerColumnsJson];
                      next[ci] = { ...col, title: e.target.value };
                      setForm({ ...form, footerColumnsJson: next });
                    }}
                    className="font-semibold rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs text-[var(--fg)]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        footerColumnsJson: form.footerColumnsJson.filter((_, i) => i !== ci),
                      })
                    }
                    className="text-[11px] font-semibold text-rose-700 dark:text-rose-400"
                  >
                    Remove Column
                  </button>
                </div>
                {col.links.map((l, li) => (
                  <div key={li} className="flex gap-2">
                    <input
                      value={l.label}
                      onChange={(e) => {
                        const next = [...form.footerColumnsJson];
                        const links = [...col.links];
                        links[li] = { ...l, label: e.target.value };
                        next[ci] = { ...col, links };
                        setForm({ ...form, footerColumnsJson: next });
                      }}
                      className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--fg)]"
                    />
                    <input
                      value={l.href}
                      onChange={(e) => {
                        const next = [...form.footerColumnsJson];
                        const links = [...col.links];
                        links[li] = { ...l, href: e.target.value };
                        next[ci] = { ...col, links };
                        setForm({ ...form, footerColumnsJson: next });
                      }}
                      className="flex-1 font-mono rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--fg)]"
                    />
                  </div>
                ))}
              </div>
            ))}
          </section>
        </div>
      )}

      {activeTab === 'HOMEPAGE' && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--fg)]">Homepage Sections</h2>
            <Link
              href="/homepage"
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              Open Homepage Hero Editor â†’
            </Link>
          </div>
          <label className="block text-xs font-medium text-[var(--fg)]">
            <input
              type="checkbox"
              className="mr-2"
              checked={Boolean(form.homepageSectionsJson.showHowItWorks ?? true)}
              onChange={(e) =>
                setForm({
                  ...form,
                  homepageSectionsJson: {
                    ...form.homepageSectionsJson,
                    showHowItWorks: e.target.checked,
                  },
                })
              }
            />
            Show &ldquo;How Tool Sphere Works&rdquo; section
          </label>
          <label className="block text-xs font-medium text-[var(--fg)]">
            <input
              type="checkbox"
              className="mr-2"
              checked={Boolean(form.homepageSectionsJson.showStatsRow ?? true)}
              onChange={(e) =>
                setForm({
                  ...form,
                  homepageSectionsJson: {
                    ...form.homepageSectionsJson,
                    showStatsRow: e.target.checked,
                  },
                })
              }
            />
            Show platform summary row
          </label>
        </section>
      )}

      {activeTab === 'ANNOUNCEMENTS' && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--fg)]">Top Announcement Bar</h2>
            <Link
              href="/cms-appearance/announcements"
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              Manage Scheduled Announcements â†’
            </Link>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--fg)]">
            <input
              type="checkbox"
              checked={form.announcementBarActive}
              onChange={(e) => setForm({ ...form, announcementBarActive: e.target.checked })}
            />
            Enable global announcement bar
          </label>
          <input
            value={form.announcementBarText}
            onChange={(e) => setForm({ ...form, announcementBarText: e.target.value })}
            placeholder="Announcement message"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <input
            value={form.announcementBarUrl}
            onChange={(e) => setForm({ ...form, announcementBarUrl: e.target.value })}
            placeholder="/tools (optional link URL)"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
        </section>
      )}

      {activeTab === 'SEO' && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--fg)]">Global Storefront Meta &amp; Scripts</h2>
            <Link href="/seo" className="text-xs font-semibold text-[var(--primary)] hover:underline">
              Open 11-Tab SEO &amp; Search Growth Hub â†’
            </Link>
          </div>
          <input
            value={form.metaTitle}
            onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
            placeholder="Default Meta Title"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <textarea
            rows={3}
            value={form.metaDescription}
            onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
            placeholder="Default Meta Description"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <input
            value={form.metaKeywords}
            onChange={(e) => setForm({ ...form, metaKeywords: e.target.value })}
            placeholder="Comma-separated keywords"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--fg)]"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <textarea
              rows={4}
              value={form.headerScripts}
              onChange={(e) => setForm({ ...form, headerScripts: e.target.value })}
              placeholder="Optional header scripts"
              className="w-full font-mono rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--fg)]"
            />
            <textarea
              rows={4}
              value={form.footerScripts}
              onChange={(e) => setForm({ ...form, footerScripts: e.target.value })}
              placeholder="Optional footer scripts"
              className="w-full font-mono rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--fg)]"
            />
          </div>
        </section>
      )}
    </div>
  );
}
