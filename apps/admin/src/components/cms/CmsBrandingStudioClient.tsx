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
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);

  const handleUploadAsset = async (
    slot:
      | 'logoLight'
      | 'logoDark'
      | 'favicon'
      | 'ogBanner'
      | 'pwaIcon512'
      | 'pwaIcon192'
      | 'pwaIcon180'
      | 'authLogin'
      | 'authRegister',
    file: File,
    onUploaded: (publicUrl: string) => void,
  ) => {
    setUploadingSlot(slot);
    try {
      const presigned = await adminFetch<{
        provider?: 'CLOUDINARY' | 'S3_R2';
        uploadUrl: string;
        publicUrl: string;
        fields?: Record<string, string>;
      }>('/admin/cms/site-branding/upload-url', {
        method: 'POST',
        body: JSON.stringify({
          slot,
          contentType: file.type || 'image/png',
          sizeBytes: file.size,
        }),
      });

      let finalUrl = presigned.publicUrl;
      if (presigned.provider === 'CLOUDINARY' && presigned.fields) {
        const fd = new FormData();
        for (const [k, v] of Object.entries(presigned.fields)) {
          fd.append(k, v);
        }
        fd.append('file', file);
        const upRes = await fetch(presigned.uploadUrl, {
          method: 'POST',
          body: fd,
        });
        if (!upRes.ok) {
          const errText = await upRes.text().catch(() => '');
          throw new Error(`Cloudinary upload failed (${upRes.status}). ${errText.slice(0, 140)}`);
        }
        const upJson = (await upRes.json()) as { secure_url?: string };
        if (!upJson.secure_url) {
          throw new Error('Cloudinary did not return a secure_url.');
        }
        finalUrl = upJson.secure_url;
        onUploaded(finalUrl);
        pushAdminToast('success', 'Asset uploaded to Cloudinary — save draft or publish to apply.');
      } else {
        const putRes = await fetch(presigned.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type || 'image/png' },
          body: file,
        });
        if (!putRes.ok) {
          throw new Error(`Upload to R2 failed (${putRes.status}).`);
        }
        onUploaded(finalUrl);
        pushAdminToast('success', 'Asset uploaded to R2 — save draft or publish to apply.');
      }
    } catch (e) {
      pushAdminToast('error', e instanceof Error ? e.message : 'Asset upload failed');
    } finally {
      setUploadingSlot(null);
    }
  };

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
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('ts-branding-updated'));
      }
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
              className="cursor-pointer rounded-full border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-700 dark:text-rose-400"
            >
              Discard Draft
            </button>
          ) : null}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveDraft()}
            className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--ui-primary)]"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handlePublish()}
            className="btn-sovereign px-5 py-2 text-xs font-semibold disabled:opacity-50"
          >
            {saving ? 'Publishing…' : 'Publish Live'}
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
        <section className="pearl-card p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Site Name</span>
              <input
                value={form.siteName}
                onChange={(e) => setForm({ ...form, siteName: e.target.value })}
                className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Site Tagline</span>
              <input
                value={form.siteTagline}
                onChange={(e) => setForm({ ...form, siteTagline: e.target.value })}
                className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--fg-muted)]">Logo URL (Light Mode)</span>
                <label className="cursor-pointer font-semibold text-[var(--primary)] hover:underline">
                  {uploadingSlot === 'logoLight' ? 'Uploading…' : 'Upload Asset'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleUploadAsset('logoLight', f, (url) => setForm((p) => ({ ...p, logoLightUrl: url })));
                    }}
                  />
                </label>
              </div>
              <input
                value={form.logoLightUrl}
                onChange={(e) => setForm({ ...form, logoLightUrl: e.target.value })}
                placeholder="https://.../logo-light.svg"
                className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--fg-muted)]">Logo URL (Dark Mode)</span>
                <label className="cursor-pointer font-semibold text-[var(--primary)] hover:underline">
                  {uploadingSlot === 'logoDark' ? 'Uploading…' : 'Upload Asset'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleUploadAsset('logoDark', f, (url) => setForm((p) => ({ ...p, logoDarkUrl: url })));
                    }}
                  />
                </label>
              </div>
              <input
                value={form.logoDarkUrl}
                onChange={(e) => setForm({ ...form, logoDarkUrl: e.target.value })}
                placeholder="https://.../logo-dark.svg"
                className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--fg-muted)]">Favicon URL</span>
                <label className="cursor-pointer font-semibold text-[var(--primary)] hover:underline">
                  {uploadingSlot === 'favicon' ? 'Uploading…' : 'Upload Asset'}
                  <input
                    type="file"
                    accept="image/png,image/x-icon,image/svg+xml,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleUploadAsset('favicon', f, (url) => setForm((p) => ({ ...p, faviconUrl: url })));
                    }}
                  />
                </label>
              </div>
              <input
                value={form.faviconUrl}
                onChange={(e) => setForm({ ...form, faviconUrl: e.target.value })}
                placeholder="https://.../favicon.png"
                className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[var(--fg-muted)]">OpenGraph Banner URL</span>
                <label className="cursor-pointer font-semibold text-[var(--primary)] hover:underline">
                  {uploadingSlot === 'ogBanner' ? 'Uploading…' : 'Upload Asset'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) void handleUploadAsset('ogBanner', f, (url) => setForm((p) => ({ ...p, ogBannerUrl: url })));
                    }}
                  />
                </label>
              </div>
              <input
                value={form.ogBannerUrl}
                onChange={(e) => setForm({ ...form, ogBannerUrl: e.target.value })}
                placeholder="https://.../og-banner.png (1200×630)"
                className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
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
                className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
              >
                <option value="SYSTEM">System</option>
                <option value="LIGHT">Light</option>
                <option value="DARK">Dark</option>
              </select>
            </label>
          </div>

          {/* Live Light / Dark Brand & Logo Preview (GCS Parity) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--fg)]">Live Storefront Header Preview</span>
              <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 text-[11px] font-semibold">
                {(['desktop', 'tablet', 'mobile'] as const).map((vp) => (
                  <button
                    key={vp}
                    type="button"
                    onClick={() => setPreviewViewport(vp)}
                    className={`cursor-pointer rounded-full px-3 py-1 capitalize ${
                      previewViewport === vp
                        ? 'bg-[var(--bg-surface)] text-[var(--ui-primary)] shadow-sm'
                        : 'text-[var(--fg-muted)]'
                    }`}
                  >
                    {vp}
                  </button>
                ))}
              </div>
            </div>
            <div
              className={`mx-auto grid grid-cols-1 gap-3 transition-all ${
                previewViewport === 'mobile'
                  ? 'max-w-[360px]'
                  : previewViewport === 'tablet'
                    ? 'max-w-[768px] md:grid-cols-2'
                    : 'md:grid-cols-2'
              }`}
            >
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-slate-900">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Light Header Preview
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {form.logoLightUrl ? (
                    <img
                      src={form.logoLightUrl}
                      alt="Light logo preview"
                      style={{
                        height: `${Number(form.homepageSectionsJson.headerLogoHeightPx ?? 34)}px`,
                        maxWidth: `${Number(form.homepageSectionsJson.logoMaxWidthPx ?? 200)}px`,
                      }}
                      className="object-contain"
                    />
                  ) : (
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold text-white"
                      style={{ backgroundColor: form.primaryColorHex }}
                    >
                      {form.siteName.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  {!(form.logoLightUrl && Boolean(form.homepageSectionsJson.hideBrandTextWhenLogoActive)) ? (
                    <span className="text-sm font-bold">{form.siteName}</span>
                  ) : null}
                </div>
                <span
                  className="rounded-full px-3 py-1 text-[11px] font-semibold text-white"
                  style={{ backgroundColor: form.primaryColorHex }}
                >
                  Sign in
                </span>
              </div>
            </div>
            <div
              className="rounded-xl border border-slate-800 p-4 text-slate-100"
              style={{ backgroundColor: form.darkBgColorHex || '#0B0E14' }}
            >
              <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Dark Header Preview
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {form.logoDarkUrl || form.logoLightUrl ? (
                    <img
                      src={form.logoDarkUrl || form.logoLightUrl}
                      alt="Dark logo preview"
                      style={{
                        height: `${Number(form.homepageSectionsJson.headerLogoHeightPx ?? 34)}px`,
                        maxWidth: `${Number(form.homepageSectionsJson.logoMaxWidthPx ?? 200)}px`,
                      }}
                      className="object-contain"
                    />
                  ) : (
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold text-white"
                      style={{ backgroundColor: form.primaryColorHex }}
                    >
                      {form.siteName.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  {!((form.logoDarkUrl || form.logoLightUrl) && Boolean(form.homepageSectionsJson.hideBrandTextWhenLogoActive)) ? (
                    <span className="text-sm font-bold">{form.siteName}</span>
                  ) : null}
                </div>
                <span
                  className="rounded-full px-3 py-1 text-[11px] font-semibold text-white"
                  style={{ backgroundColor: form.primaryColorHex }}
                >
                  Sign in
                </span>
              </div>
            </div>
          </div>
          </div>

          {/* Logo Sizing Controls (GCS Parity) */}
          <div className="glass-inset-panel space-y-3 p-4">
            <div className="text-xs font-bold text-[var(--fg)]">Logo Sizing &amp; Header Display</div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--fg-muted)]">Header Logo Height (px)</span>
                <input
                  type="number"
                  min={20}
                  max={72}
                  value={Number(form.homepageSectionsJson.headerLogoHeightPx ?? 34)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homepageSectionsJson: {
                        ...form.homepageSectionsJson,
                        headerLogoHeightPx: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs text-[var(--fg)]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--fg-muted)]">Footer Logo Height (px)</span>
                <input
                  type="number"
                  min={20}
                  max={72}
                  value={Number(form.homepageSectionsJson.footerLogoHeightPx ?? 32)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homepageSectionsJson: {
                        ...form.homepageSectionsJson,
                        footerLogoHeightPx: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs text-[var(--fg)]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--fg-muted)]">Logo Max Width (px)</span>
                <input
                  type="number"
                  min={80}
                  max={360}
                  value={Number(form.homepageSectionsJson.logoMaxWidthPx ?? 200)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homepageSectionsJson: {
                        ...form.homepageSectionsJson,
                        logoMaxWidthPx: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 font-mono text-xs text-[var(--fg)]"
                />
              </label>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--fg)]">
              <input
                type="checkbox"
                checked={Boolean(form.homepageSectionsJson.hideBrandTextWhenLogoActive ?? false)}
                onChange={(e) =>
                  setForm({
                    ...form,
                    homepageSectionsJson: {
                      ...form.homepageSectionsJson,
                      hideBrandTextWhenLogoActive: e.target.checked,
                    },
                  })
                }
              />
              Hide brand text wordmark when logo image is active
            </label>
          </div>

          {/* PWA App Icons Trio (GCS Parity) */}
          <div className="glass-inset-panel space-y-3 p-4">
            <div className="text-xs font-bold text-[var(--fg)]">PWA &amp; Touch App Icons</div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {(
                [
                  ['pwaIcon512Url', '512×512 PNG (Splash / Store)'],
                  ['pwaIcon192Url', '192×192 PNG (Android / Chrome)'],
                  ['pwaIcon180Url', '180×180 PNG (iOS Home Screen)'],
                ] as const
              ).map(([field, label]) => {
                const url = String(form.homepageSectionsJson[field] ?? '');
                return (
                  <div key={field} className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-3">
                    <div className="flex items-center gap-2.5">
                      {url ? (
                        <img
                          src={url}
                          alt={label}
                          className="h-10 w-10 rounded-lg border border-[var(--border)] object-contain"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-dashed border-[var(--border)] text-[10px] font-mono text-[var(--fg-muted)]">
                          PNG
                        </div>
                      )}
                      <span className="text-[11px] font-semibold text-[var(--fg)]">{label}</span>
                    </div>
                    <input
                      value={url}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          homepageSectionsJson: {
                            ...form.homepageSectionsJson,
                            [field]: e.target.value,
                          },
                        })
                      }
                      placeholder="https://.../icon.png"
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs text-[var(--fg)]"
                    />
                  </div>
                );
              })}
            </div>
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
                    className="w-full font-mono glass-inset-panel px-2.5 py-2 text-xs text-[var(--fg)]"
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

          {/* Authentication Pages Visual Panel (GCS Parity) */}
          <div className="glass-inset-panel space-y-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[var(--fg)]">
                  Authentication Pages Visual Panel (Login &amp; Registration)
                </div>
                <p className="text-[11px] text-[var(--fg-muted)]">
                  Manage the visual showcase shown alongside Login and Sign Up forms.
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--fg)]">
                <input
                  type="checkbox"
                  checked={Boolean(form.homepageSectionsJson.authVisualEnabled ?? true)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homepageSectionsJson: {
                        ...form.homepageSectionsJson,
                        authVisualEnabled: e.target.checked,
                      },
                    })
                  }
                />
                Show Visual Panel
              </label>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {(
                [
                  ['authLoginVisualUrl', 'Login Page Visual URL'],
                  ['authRegisterVisualUrl', 'Registration Page Visual URL'],
                ] as const
              ).map(([field, label]) => {
                const url = String(form.homepageSectionsJson[field] ?? '');
                return (
                  <div key={field} className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-3">
                    <span className="block text-[11px] font-semibold text-[var(--fg-muted)]">{label}</span>
                    {url ? (
                      <img
                        src={url}
                        alt={label}
                        className="h-28 w-full rounded-lg border border-[var(--border)] object-contain"
                      />
                    ) : (
                      <div className="grid h-28 place-items-center rounded-lg border border-dashed border-[var(--border)] text-[11px] text-[var(--fg-muted)]">
                        No visual configured
                      </div>
                    )}
                    <input
                      value={url}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          homepageSectionsJson: {
                            ...form.homepageSectionsJson,
                            [field]: e.target.value,
                          },
                        })
                      }
                      placeholder="https://.../auth-visual.png"
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs text-[var(--fg)]"
                    />
                  </div>
                );
              })}
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--fg-muted)]">Visual Panel Headline</span>
                <input
                  value={String(form.homepageSectionsJson.authVisualHeadline ?? '')}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homepageSectionsJson: {
                        ...form.homepageSectionsJson,
                        authVisualHeadline: e.target.value,
                      },
                    })
                  }
                  placeholder="Fast, private tools right in your browser"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--fg)]"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--fg-muted)]">Visual Panel Subtitle</span>
                <input
                  value={String(form.homepageSectionsJson.authVisualSubtext ?? '')}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homepageSectionsJson: {
                        ...form.homepageSectionsJson,
                        authVisualSubtext: e.target.value,
                      },
                    })
                  }
                  placeholder="No unnecessary uploads. Your files stay yours."
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--fg)]"
                />
              </label>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'NAVIGATION' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="pearl-card p-5 space-y-3">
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
              <div key={idx} className="glass-inset-panel flex flex-wrap items-center gap-2 p-2.5">
                <input
                  value={link.label}
                  onChange={(e) => {
                    const next = [...form.headerNavLinksJson];
                    next[idx] = { ...link, label: e.target.value };
                    setForm({ ...form, headerNavLinksJson: next });
                  }}
                  placeholder="Label"
                  className="min-w-[100px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-[var(--fg)]"
                />
                <input
                  value={link.href}
                  onChange={(e) => {
                    const next = [...form.headerNavLinksJson];
                    next[idx] = { ...link, href: e.target.value };
                    setForm({ ...form, headerNavLinksJson: next });
                  }}
                  placeholder="/tools"
                  className="min-w-[110px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--fg)]"
                />
                <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[var(--fg-muted)]">
                  <input
                    type="checkbox"
                    checked={Boolean(link.highlight)}
                    onChange={(e) => {
                      const next = [...form.headerNavLinksJson];
                      next[idx] = { ...link, highlight: e.target.checked };
                      setForm({ ...form, headerNavLinksJson: next });
                    }}
                  />
                  Highlight
                </label>
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => {
                    const next = [...form.headerNavLinksJson];
                    [next[idx - 1], next[idx]] = [next[idx]!, next[idx - 1]!];
                    setForm({ ...form, headerNavLinksJson: next });
                  }}
                  aria-label="Move link up"
                  className="cursor-pointer rounded-full border border-[var(--border)] px-2 py-0.5 text-xs disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={idx === form.headerNavLinksJson.length - 1}
                  onClick={() => {
                    const next = [...form.headerNavLinksJson];
                    [next[idx], next[idx + 1]] = [next[idx + 1]!, next[idx]!];
                    setForm({ ...form, headerNavLinksJson: next });
                  }}
                  aria-label="Move link down"
                  className="cursor-pointer rounded-full border border-[var(--border)] px-2 py-0.5 text-xs disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      headerNavLinksJson: form.headerNavLinksJson.filter((_, i) => i !== idx),
                    })
                  }
                  className="cursor-pointer text-xs font-semibold text-rose-700 dark:text-rose-400"
                >
                  Remove
                </button>
              </div>
            ))}
          </section>

          <section className="pearl-card p-5 space-y-3">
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
                className="glass-inset-panel p-3 space-y-2"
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
                  <div key={li} className="flex items-center gap-2">
                    <input
                      value={l.label}
                      onChange={(e) => {
                        const next = [...form.footerColumnsJson];
                        const links = [...col.links];
                        links[li] = { ...l, label: e.target.value };
                        next[ci] = { ...col, links };
                        setForm({ ...form, footerColumnsJson: next });
                      }}
                      placeholder="Link label"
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
                      placeholder="/tools"
                      className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-xs text-[var(--fg)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...form.footerColumnsJson];
                        next[ci] = { ...col, links: col.links.filter((_, i) => i !== li) };
                        setForm({ ...form, footerColumnsJson: next });
                      }}
                      aria-label="Remove footer link"
                      className="cursor-pointer px-1.5 text-xs font-bold text-rose-700 dark:text-rose-400"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const next = [...form.footerColumnsJson];
                    next[ci] = { ...col, links: [...col.links, { label: 'New Link', href: '/tools' }] };
                    setForm({ ...form, footerColumnsJson: next });
                  }}
                  className="cursor-pointer text-[11px] font-semibold text-[var(--primary)] hover:underline"
                >
                  + Add Link
                </button>
              </div>
            ))}
          </section>
        </div>
      )}

      {activeTab === 'HOMEPAGE' && (
        <section className="pearl-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--fg)]">Homepage Sections</h2>
            <Link
              href="/homepage"
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              Open Homepage Hero Editor →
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
        <section className="pearl-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--fg)]">Top Announcement Bar</h2>
            <Link
              href="/cms-appearance/announcements"
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
            >
              Manage Scheduled Announcements →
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
            className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
          />
          <input
            value={form.announcementBarUrl}
            onChange={(e) => setForm({ ...form, announcementBarUrl: e.target.value })}
            placeholder="/tools (optional link URL)"
            className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
          />
          {form.announcementBarText.trim() ? (
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                Live Banner Preview
              </div>
              <div
                className="rounded-xl px-4 py-2 text-center text-xs font-semibold text-white"
                style={{ backgroundColor: form.primaryColorHex }}
              >
                {form.announcementBarText}
                {form.announcementBarUrl ? (
                  <span className="ml-2 underline">{form.announcementBarUrl}</span>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Maintenance ETA & Post-Maintenance Release Popup (GCS Parity) */}
          <div className="glass-inset-panel space-y-3 p-4">
            <div className="text-xs font-bold text-[var(--fg)]">
              Maintenance Schedule &amp; Post-Maintenance Release Popup
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--fg-muted)]">Estimated Duration (ETA)</span>
                <select
                  value={String(form.homepageSectionsJson.maintenanceEtaPreset ?? '30 minutes')}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homepageSectionsJson: {
                        ...form.homepageSectionsJson,
                        maintenanceEtaPreset: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--fg)]"
                >
                  <option value="15 minutes">15 minutes</option>
                  <option value="30 minutes">30 minutes</option>
                  <option value="1 hour">1 hour</option>
                  <option value="2 hours">2 hours</option>
                  <option value="TBD">TBD</option>
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--fg-muted)]">Release ID (for popup)</span>
                <input
                  value={String(form.homepageSectionsJson.postMaintenanceReleaseId ?? '')}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      homepageSectionsJson: {
                        ...form.homepageSectionsJson,
                        postMaintenanceReleaseId: e.target.value,
                      },
                    })
                  }
                  placeholder="e.g. v2.4"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-xs text-[var(--fg)]"
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Maintenance Message</span>
              <textarea
                rows={2}
                value={String(form.homepageSectionsJson.maintenanceMessage ?? '')}
                onChange={(e) =>
                  setForm({
                    ...form,
                    homepageSectionsJson: {
                      ...form.homepageSectionsJson,
                      maintenanceMessage: e.target.value,
                    },
                  })
                }
                placeholder="Scheduled maintenance in progress. We will be back shortly."
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--fg)]">
              <input
                type="checkbox"
                checked={Boolean(form.homepageSectionsJson.postMaintenancePopupEnabled ?? false)}
                onChange={(e) =>
                  setForm({
                    ...form,
                    homepageSectionsJson: {
                      ...form.homepageSectionsJson,
                      postMaintenancePopupEnabled: e.target.checked,
                    },
                  })
                }
              />
              Show &ldquo;What&rsquo;s New&rdquo; popup once after maintenance completes
            </label>
            <textarea
              rows={2}
              value={String(form.homepageSectionsJson.postMaintenanceUpgradedText ?? '')}
              onChange={(e) =>
                setForm({
                  ...form,
                  homepageSectionsJson: {
                    ...form.homepageSectionsJson,
                    postMaintenanceUpgradedText: e.target.value,
                  },
                })
              }
              placeholder="Summary of improvements (Title | Description per line)"
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--fg)]"
            />
          </div>
        </section>
      )}

      {activeTab === 'SEO' && (
        <section className="pearl-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--fg)]">Global Storefront Meta &amp; Scripts</h2>
            <Link href="/seo" className="text-xs font-semibold text-[var(--primary)] hover:underline">
              Open 11-Tab SEO &amp; Search Growth Hub →
            </Link>
          </div>
          <input
            value={form.metaTitle}
            onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
            placeholder="Default Meta Title"
            className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
          />
          <textarea
            rows={3}
            value={form.metaDescription}
            onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
            placeholder="Default Meta Description"
            className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
          />
          <input
            value={form.metaKeywords}
            onChange={(e) => setForm({ ...form, metaKeywords: e.target.value })}
            placeholder="Comma-separated keywords"
            className="w-full glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <textarea
              rows={4}
              value={form.headerScripts}
              onChange={(e) => setForm({ ...form, headerScripts: e.target.value })}
              placeholder="Optional header scripts"
              className="w-full font-mono glass-inset-panel p-3 text-xs text-[var(--fg)]"
            />
            <textarea
              rows={4}
              value={form.footerScripts}
              onChange={(e) => setForm({ ...form, footerScripts: e.target.value })}
              placeholder="Optional footer scripts"
              className="w-full font-mono glass-inset-panel p-3 text-xs text-[var(--fg)]"
            />
          </div>
        </section>
      )}
    </div>
  );
}
