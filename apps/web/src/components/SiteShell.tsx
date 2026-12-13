'use client';

import type { ToolMetadata } from '@toolsphere/tools';
import { Button, ThemeProvider, useTheme } from '@toolsphere/ui';
import Link from 'next/link';
import React from 'react';
import {
  DEFAULT_PUBLIC_BRANDING,
  DEFAULT_PUBLIC_LANGUAGES,
  type PublicAnnouncement,
  type PublicBrandingConfig,
  type PublicLanguagesConfig,
  type PublicPlatformVariables,
} from '@/lib/publicCatalog';
import { openGlobalSearch } from '@/lib/toolSearch';
import { CookieConsent } from './CookieConsent';
import { GlobalSearchModal } from './GlobalSearchModal';
import { LanguageSwitcher, resolveOptionMeta, type ActiveLanguageOption } from './LanguageSwitcher';
import { LiveDomTranslator } from './LiveDomTranslator';

export interface I18nContextValue {
  readonly locale: string;
  readonly t: (key: string, fallback: string) => string;
  readonly setLocale: (code: string) => void;
}

const I18nContext = React.createContext<I18nContextValue>({
  locale: 'en',
  t: (_key, fallback) => fallback,
  setLocale: () => undefined,
});

export function useI18n(): I18nContextValue {
  return React.useContext(I18nContext);
}

function ThemeToggle() {
  const { mode, setMode } = useTheme();
  return (
    <div
      className="inline-flex shrink-0 overflow-hidden rounded-lg border border-hairline bg-inset p-0.5"
      role="group"
      aria-label="Color theme"
    >
      {(['light', 'dark', 'system'] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => setMode(m)}
          className={`cursor-pointer whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium capitalize transition-colors duration-fast ${
            mode === m ? 'bg-surface text-ink-primary shadow-sm' : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          {m}
        </button>
      ))}
    </div>
  );
}

export function SiteShell({
  children,
  runtimeVars,
  branding = DEFAULT_PUBLIC_BRANDING,
  languages = DEFAULT_PUBLIC_LANGUAGES,
  announcements = [],
  tools = [],
}: {
  readonly children: React.ReactNode;
  readonly runtimeVars?: PublicPlatformVariables;
  readonly branding?: PublicBrandingConfig;
  readonly languages?: PublicLanguagesConfig;
  readonly announcements?: readonly PublicAnnouncement[];
  readonly tools?: readonly ToolMetadata[];
}) {
  const [dismissedIds, setDismissedIds] = React.useState<string[]>([]);
  const [isSignedIn, setIsSignedIn] = React.useState<boolean | null>(null);
  const [locale, setLocale] = React.useState<string>(languages.defaultLocale || 'en');
  const [dict, setDict] = React.useState<Record<string, string>>({});
  const t = React.useCallback((key: string, fallback: string) => dict[key] || fallback, [dict]);

  const langOptions = React.useMemo<ActiveLanguageOption[]>(() => {
    if (Array.isArray(languages.packs) && languages.packs.length > 0) {
      return languages.packs.map((p) => ({
        code: p.code.toLowerCase(),
        name: p.name,
        nativeName: p.nativeName,
        direction: p.direction === 'rtl' ? 'rtl' : 'ltr',
      }));
    }
    return languages.enabledLocales.map((c) => resolveOptionMeta(c));
  }, [languages.enabledLocales, languages.packs]);

  const applyLocaleDictionary = React.useCallback(
    (code: string) => {
      const normalized = code.toLowerCase();
      setLocale(normalized);
      document.documentElement.lang = normalized;
      const opt = langOptions.find((o) => o.code === normalized);
      document.documentElement.dir = opt?.direction === 'rtl' ? 'rtl' : 'ltr';
      try {
        const cached = window.localStorage.getItem(`ts_i18n_${normalized}`);
        if (cached) {
          const parsed = JSON.parse(cached) as Record<string, string>;
          if (parsed && typeof parsed === 'object') setDict(parsed);
        }
      } catch {
        // ignore invalid cache
      }
      const apiBase =
        process.env.NEXT_PUBLIC_API_URL ??
        (window.location.hostname !== 'localhost' ? '/api/v1' : 'http://localhost:4000/api/v1');
      void fetch(`${apiBase}/i18n/${encodeURIComponent(normalized)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { direction?: string; messages?: Record<string, string> } | null) => {
          if (!data?.messages) return;
          setDict(data.messages);
          if (data.direction === 'rtl' || data.direction === 'ltr') {
            document.documentElement.dir = data.direction;
          }
          try {
            window.localStorage.setItem(`ts_i18n_${normalized}`, JSON.stringify(data.messages));
          } catch {
            // ignore quota errors
          }
        })
        .catch(() => undefined);
    },
    [langOptions],
  );

  const handleSelectLocale = React.useCallback(
    (next: string) => {
      // Apply for the current session only; refreshing the page resets to browser/system default.
      applyLocaleDictionary(next);
    },
    [applyLocaleDictionary],
  );

  const activeAnnouncement = announcements.find((a) => {
    if (dismissedIds.includes(a.id)) return false;
    if (a.targetAudience === 'SIGNED_IN' && isSignedIn !== true) return false;
    if (a.targetAudience === 'GUESTS' && isSignedIn === true) return false;
    return true;
  });

  React.useEffect(() => {
    try {
      setIsSignedIn(document.cookie.includes('ts_wb_hint='));
      const enabledSet = new Set(langOptions.map((o) => o.code));
      // Clear any previously persisted manual selection so refresh always uses browser/system default.
      window.localStorage.removeItem('ts-locale');

      let chosen = '';
      // Auto-detect browser/system default language against enabled packs
      const browserPrefs =
        Array.isArray(navigator.languages) && navigator.languages.length > 0
          ? navigator.languages
          : [navigator.language || ''];
      for (const rawPref of browserPrefs) {
        const pref = (rawPref || '').toLowerCase();
        const base = pref.split('-')[0] ?? '';
        if (pref && enabledSet.has(pref)) {
          chosen = pref;
          break;
        }
        if (base && enabledSet.has(base)) {
          chosen = base;
          break;
        }
      }
      if (!chosen) {
        chosen = (languages.defaultLocale || 'en').toLowerCase();
      }
      applyLocaleDictionary(chosen);

      // Report unsupported browser locale once per session for Admin demand list
      const navLang = (navigator.language || '').toLowerCase().split('-')[0] ?? '';
      if (
        navLang &&
        navLang.length === 2 &&
        navLang !== 'en' &&
        !enabledSet.has(navLang) &&
        !window.sessionStorage.getItem('ts_locale_demand_sent')
      ) {
        window.sessionStorage.setItem('ts_locale_demand_sent', '1');
        const apiUrl =
          process.env.NEXT_PUBLIC_API_URL ??
          (window.location.hostname !== 'localhost'
            ? '/api/v1'
            : 'http://localhost:4000/api/v1');
        void fetch(`${apiUrl}/i18n/demand`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: navLang }),
        }).catch(() => undefined);
      }
    } catch {
      // Ignore storage errors
    }

    const reported = new Set<string>();
    const onWinError = (event: ErrorEvent) => {
      if (!event.message || reported.size >= 5) return;
      if (event.message.includes('client-error')) return;
      const key = `${event.message}:${window.location.pathname}`;
      if (reported.has(key)) return;
      reported.add(key);
      const apiBase =
        process.env.NEXT_PUBLIC_API_URL ??
        (window.location.hostname !== 'localhost' ? '/api/v1' : 'http://localhost:4000/api/v1');
      void fetch(`${apiBase}/registry/client-error`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: event.message.slice(0, 400),
          source: 'web-window',
          path: window.location.pathname,
        }),
      }).catch(() => undefined);
    };
    const syncAuthHint = () => setIsSignedIn(document.cookie.includes('ts_wb_hint='));
    window.addEventListener('ts-auth-changed', syncAuthHint);
    window.addEventListener('error', onWinError);
    return () => {
      window.removeEventListener('ts-auth-changed', syncAuthHint);
      window.removeEventListener('error', onWinError);
    };
  }, [applyLocaleDictionary, langOptions, languages.defaultLocale]);

  const i18nValue = React.useMemo<I18nContextValue>(
    () => ({ locale, t, setLocale: handleSelectLocale }),
    [locale, t, handleSelectLocale],
  );

  return (
    <I18nContext.Provider value={i18nValue}>
      <ThemeProvider>
        <div className="min-h-screen bg-canvas text-ink-primary">
        {runtimeVars?.maintenanceMode ? (
          <div className="border-b border-amber-500/30 bg-amber-500/15 px-4 py-2 text-center text-xs font-medium text-amber-900 dark:text-amber-200">
            {runtimeVars.maintenanceMessage || 'Scheduled maintenance is underway.'}
          </div>
        ) : activeAnnouncement ? (
          <div className="flex items-center justify-center gap-3 border-b border-[#0071e7]/25 bg-[#0071e7]/10 px-4 py-2 text-center text-xs font-medium text-ink-primary">
            <span>{activeAnnouncement.text}</span>
            {activeAnnouncement.linkUrl ? (
              <Link href={activeAnnouncement.linkUrl} className="font-semibold text-[#0071e7] underline hover:opacity-80">
                {activeAnnouncement.linkLabel || 'Learn more →'}
              </Link>
            ) : null}
            {activeAnnouncement.isDismissible ? (
              <button
                type="button"
                aria-label="Dismiss announcement"
                onClick={() => setDismissedIds((prev) => [...prev, activeAnnouncement.id])}
                className="ml-1 cursor-pointer text-ink-muted hover:text-ink-primary"
              >
                ✕
              </button>
            ) : null}
          </div>
        ) : runtimeVars?.announcementEnabled && runtimeVars.announcementText ? (
          <div className="border-b border-[#0071e7]/25 bg-[#0071e7]/10 px-4 py-2 text-center text-xs font-medium text-ink-primary">
            {runtimeVars.announcementText}
          </div>
        ) : null}
        <header className="sticky top-0 z-40 border-b border-hairline bg-surface/95 backdrop-blur-sm">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 md:h-16 md:px-6">
            <Link href="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap font-display text-lg font-bold tracking-tight">
              {(() => {
                const lightSrc = branding.logoLightUrl || branding.logoUrl || '';
                const darkSrc = branding.logoDarkUrl || branding.logoUrl || lightSrc;
                const hasLogo = Boolean(lightSrc || darkSrc);
                const heightPx = Math.min(64, Math.max(20, branding.headerLogoHeightPx ?? 32));
                const showText = !(hasLogo && branding.hideBrandTextWhenLogoActive);
                return (
                  <>
                    {hasLogo ? (
                      <>
                        {lightSrc ? (
                          <img
                            src={lightSrc}
                            alt={branding.brandName}
                            style={{ height: `${heightPx}px` }}
                            className="ts-logo-light w-auto max-w-[180px] shrink-0 object-contain"
                          />
                        ) : null}
                        {darkSrc ? (
                          <img
                            src={darkSrc}
                            alt={branding.brandName}
                            style={{ height: `${heightPx}px` }}
                            className="ts-logo-dark w-auto max-w-[180px] shrink-0 object-contain"
                          />
                        ) : null}
                      </>
                    ) : (
                      <span
                        aria-hidden="true"
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold text-white"
                        style={{ backgroundColor: branding.accentHex || '#0071e7' }}
                      >
                        {branding.logoMarkText || 'TS'}
                      </span>
                    )}
                    {showText ? <span className="whitespace-nowrap">{branding.brandName}</span> : null}
                  </>
                );
              })()}
            </Link>

            <nav className="hidden items-center gap-5 text-sm font-medium text-ink-muted lg:flex">
              <Link href="/tools" className="whitespace-nowrap transition-colors hover:text-ink-primary">
                {t('nav.allTools', 'All Tools')}
              </Link>
              <Link href="/category/pdf-document" className="whitespace-nowrap transition-colors hover:text-ink-primary">
                {t('nav.pdf', 'PDF')}
              </Link>
              <Link href="/category/image-photography" className="whitespace-nowrap transition-colors hover:text-ink-primary">
                {t('nav.image', 'Image')}
              </Link>
              <Link href="/category/ai-ml-automation" className="whitespace-nowrap transition-colors hover:text-ink-primary">
                {t('nav.aiWrite', 'AI Write')}
              </Link>
              {branding.showPricingLink && (runtimeVars?.enablePricingPage ?? true) ? (
                <Link href="/pricing" className="whitespace-nowrap transition-colors hover:text-ink-primary">
                  {t('nav.pricing', 'Pricing')}
                </Link>
              ) : null}
              {branding.showDashboardLink ? (
                <Link href="/dashboard" className="whitespace-nowrap transition-colors hover:text-ink-primary">
                  {t('nav.workspace', 'Workspace')}
                </Link>
              ) : null}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => openGlobalSearch()}
                aria-label="Search tools (Ctrl+K)"
                className="inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-hairline bg-inset px-3 text-xs font-medium text-ink-muted transition hover:border-[#0071e7] hover:text-ink-primary"
              >
                <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <span className="hidden sm:inline">{t('nav.search', 'Search')}</span>
                <kbd className="hidden whitespace-nowrap rounded border border-hairline bg-surface px-1.5 py-0.5 font-mono text-[10px] xl:inline-block">
                  Ctrl K
                </kbd>
              </button>
              <div className="hidden sm:block">
                <ThemeToggle />
              </div>
              {languages.allowUserSwitch && langOptions.length > 0 ? (
                <LanguageSwitcher
                  locale={locale}
                  options={langOptions}
                  onSelect={handleSelectLocale}
                />
              ) : null}
              <Link href="/auth" className="hidden shrink-0 whitespace-nowrap sm:inline-flex">
                <Button variant="primary" size="sm" className="whitespace-nowrap">
                  {t('nav.signIn', 'Sign In')}
                </Button>
              </Link>
            </div>
          </div>

          {/* Mobile & Tablet single-line horizontal nav strip (< lg) */}
          <nav
            aria-label="Quick navigation"
            className="no-scrollbar flex items-center gap-4 overflow-x-auto border-t border-hairline/70 px-4 py-2 text-xs font-medium text-ink-muted lg:hidden"
          >
            <Link href="/tools" className="shrink-0 whitespace-nowrap hover:text-ink-primary">
              {t('nav.allTools', 'All Tools')}
            </Link>
            <Link href="/category/pdf-document" className="shrink-0 whitespace-nowrap hover:text-ink-primary">
              {t('nav.pdf', 'PDF')}
            </Link>
            <Link href="/category/image-photography" className="shrink-0 whitespace-nowrap hover:text-ink-primary">
              {t('nav.image', 'Image')}
            </Link>
            <Link href="/category/ai-ml-automation" className="shrink-0 whitespace-nowrap hover:text-ink-primary">
              {t('nav.aiWrite', 'AI Write')}
            </Link>
            {branding.showPricingLink && (runtimeVars?.enablePricingPage ?? true) ? (
              <Link href="/pricing" className="shrink-0 whitespace-nowrap hover:text-ink-primary">
                {t('nav.pricing', 'Pricing')}
              </Link>
            ) : null}
            {branding.showDashboardLink ? (
              <Link href="/dashboard" className="shrink-0 whitespace-nowrap hover:text-ink-primary">
                {t('nav.workspace', 'Workspace')}
              </Link>
            ) : null}
          </nav>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-8 md:px-6 md:py-10">{children}</main>

        <footer className="border-t border-hairline bg-surface py-8 pb-24 text-sm text-ink-muted md:pb-16">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 md:px-6">
            <span>{branding.brandName} — {branding.footerNote}</span>
            <div className="flex flex-wrap gap-5">
              {branding.showPricingLink && (runtimeVars?.enablePricingPage ?? true) ? (
                <Link href="/pricing" className="hover:text-ink-primary">
                  {t('nav.pricing', 'Pricing')}
                </Link>
              ) : null}
              <Link href="/legal/terms" className="hover:text-ink-primary">
                {t('footer.terms', 'Terms of Service')}
              </Link>
              <Link href="/legal/privacy" className="hover:text-ink-primary">
                {t('footer.privacy', 'Privacy Policy')}
              </Link>
              <Link href="/legal/cookies" className="hover:text-ink-primary">
                {t('footer.cookies', 'Cookie Policy')}
              </Link>
              <Link href="/legal/acceptable-use" className="hover:text-ink-primary">
                Acceptable Use
              </Link>
              <Link href="/legal/refunds" className="hover:text-ink-primary">
                Refunds
              </Link>
            </div>
          </div>
        </footer>

        {/* Mobile Fixed BottomNavBar (< 768px) */}
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-4 border-t border-hairline bg-surface md:hidden"
        >
          <Link href="/" className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink-primary">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
            <span>Home</span>
          </Link>
          <Link href="/category/pdf-document" className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-ink-muted hover:text-[#0071e7]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            <span>PDF</span>
          </Link>
          <Link href="/category/image-photography" className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-ink-muted hover:text-[#10B981]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            <span>Media</span>
          </Link>
          <Link href="/dashboard" className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink-primary">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            <span>Recent</span>
          </Link>
        </nav>

        <CookieConsent />
        <GlobalSearchModal tools={tools} />
        <LiveDomTranslator locale={locale} />
      </div>
    </ThemeProvider>
    </I18nContext.Provider>
  );
}
