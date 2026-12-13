'use client';

import { Badge, Button, ThemeProvider, useTheme } from '@toolsphere/ui';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminCommandPalette } from './AdminCommandPalette';
import { AdminIdleGuard } from './AdminIdleGuard';
import { AdminShortcutsModal } from './AdminShortcutsModal';
import { AdminToastHost } from './AdminToastHost';

interface AdminSessionUser {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly mfaVerified: boolean;
  readonly roleCode?: string;
  readonly permissions?: readonly string[];
}

interface NavAlertSummary {
  readonly openTickets: number;
  readonly mfaBypass: boolean;
  readonly r2Configured: boolean;
}

interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly section: 'Platform' | 'Content & Billing' | 'Operations' | 'System Settings';
  readonly badgeKey?: 'openTickets';
  readonly roles?: readonly string[];
  readonly icon: React.ReactNode;
}

const NAV_ITEMS: readonly NavItem[] = [
  {
    href: '/',
    label: 'Overview',
    section: 'Platform',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="7" height="9" x="3" y="3" rx="1" />
        <rect width="7" height="5" x="14" y="3" rx="1" />
        <rect width="7" height="9" x="14" y="12" rx="1" />
        <rect width="7" height="5" x="3" y="16" rx="1" />
      </svg>
    ),
  },
  {
    href: '/registry',
    label: 'Tool Registry',
    section: 'Platform',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
  },
  {
    href: '/users',
    label: 'Users & Roles',
    section: 'Platform',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    href: '/cms-appearance/branding',
    label: 'Branding & Storefront',
    section: 'Content & Billing',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2a10 10 0 0 0 0 20 2 2 0 0 0 2-2v-1a2 2 0 0 1 2-2h1a5 5 0 0 0 0-10A10 10 0 0 0 12 2z" />
        <circle cx="8" cy="10" r="1" />
        <circle cx="12" cy="7" r="1" />
        <circle cx="16" cy="10" r="1" />
      </svg>
    ),
  },
  {
    href: '/homepage',
    label: 'Homepage Hero',
    section: 'Content & Billing',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="18" height="18" x="3" y="3" rx="2" />
        <path d="M3 9h18" />
        <path d="M9 21V9" />
      </svg>
    ),
  },
  {
    href: '/cms',
    label: 'CMS & Redirects',
    section: 'Content & Billing',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" x2="8" y1="13" y2="13" />
        <line x1="16" x2="8" y1="17" y2="17" />
      </svg>
    ),
  },
  {
    href: '/announcements',
    label: 'Announcements',
    section: 'Content & Billing',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m3 11 18-5v12L3 14v-3z" />
        <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
      </svg>
    ),
  },
  {
    href: '/languages',
    label: 'Languages',
    section: 'Content & Billing',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
        <path d="M2 12h20" />
      </svg>
    ),
  },
  {
    href: '/seo',
    label: 'SEO Manager',
    section: 'Content & Billing',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
    ),
  },
  {
    href: '/plans',
    label: 'Plans & Billing',
    section: 'Content & Billing',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="20" height="14" x="2" y="5" rx="2" />
        <line x1="2" x2="22" y1="10" y2="10" />
      </svg>
    ),
  },
  {
    href: '/support',
    label: 'Support Queue',
    section: 'Operations',
    badgeKey: 'openTickets',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    href: '/ai-support',
    label: 'AI & Credits',
    section: 'Operations',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2v4" />
        <path d="M12 18v4" />
        <path d="m4.93 4.93 2.83 2.83" />
        <path d="m16.24 16.24 2.83 2.83" />
        <path d="M2 12h4" />
        <path d="M18 12h4" />
      </svg>
    ),
  },
  {
    href: '/monitoring',
    label: 'Monitoring',
    section: 'Operations',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
  },
  {
    href: '/audit',
    label: 'Audit Logs',
    section: 'Operations',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  {
    href: '/settings/api-keys',
    label: 'API Keys Vault',
    section: 'System Settings',
    roles: ['SUPER_ADMIN', 'PLATFORM_ADMIN'],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="7.5" cy="15.5" r="5.5" />
        <path d="m21 2-9.6 9.6" />
        <path d="m15.5 7.5 3 3L22 7l-3-3" />
      </svg>
    ),
  },
  {
    href: '/settings/variables',
    label: 'Variables & Flags',
    section: 'System Settings',
    roles: ['SUPER_ADMIN', 'PLATFORM_ADMIN'],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="4" x2="20" y1="6" y2="6" />
        <circle cx="9" cy="6" r="2" fill="currentColor" />
        <line x1="4" x2="20" y1="12" y2="12" />
        <circle cx="15" cy="12" r="2" fill="currentColor" />
        <line x1="4" x2="20" y1="18" y2="18" />
        <circle cx="11" cy="18" r="2" fill="currentColor" />
      </svg>
    ),
  },
  {
    href: '/settings/email',
    label: 'Email & SMTP',
    section: 'System Settings',
    roles: ['SUPER_ADMIN', 'PLATFORM_ADMIN'],
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="20" height="16" x="2" y="4" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </svg>
    ),
  },
];

const SECTIONS: readonly NavItem['section'][] = ['Platform', 'Content & Billing', 'Operations', 'System Settings'];

function ThemeSegmented() {
  const { mode, setMode } = useTheme();
  return (
    <div
      role="group"
      aria-label="Color theme"
      className="grid grid-cols-3 gap-0.5 rounded-lg border border-hairline bg-inset p-0.5 text-[11px] font-medium"
    >
      {(['light', 'dark', 'system'] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => setMode(m)}
          className={`cursor-pointer rounded-md py-1 capitalize transition-colors ${
            mode === m ? 'bg-surface text-ink-primary shadow-xs' : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          {m}
        </button>
      ))}
    </div>
  );
}

function getInitials(user: AdminSessionUser | null): string {
  if (!user) return 'AD';
  const source = user.displayName || user.email;
  const parts = source.trim().split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? 'A') + (parts[1]?.[0] ?? 'D')).toUpperCase();
}

export function AdminShell({ children }: { readonly children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [adminUser, setAdminUser] = useState<AdminSessionUser | null>(null);
  const [alerts, setAlerts] = useState<NavAlertSummary>({ openTickets: 0, mfaBypass: false, r2Configured: true });
  const [signingOut, setSigningOut] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [brandingLoaded, setBrandingLoaded] = useState(false);
  const [branding, setBranding] = useState<{
    brandName: string;
    logoLightUrl?: string;
    logoDarkUrl?: string;
    logoUrl?: string;
    faviconUrl?: string;
    hideBrandTextWhenLogoActive?: boolean;
  }>({ brandName: 'Tool Sphere' });

  const isLoginRoute = pathname === '/login';

  // Load live published branding (logos + favicon) with instant localStorage cache to avoid TS flash
  useEffect(() => {
    let cancelled = false;
    try {
      const cached = window.localStorage.getItem('ts_admin_branding_v1');
      if (cached) {
        const parsed = JSON.parse(cached) as typeof branding;
        if (parsed && typeof parsed === 'object') {
          setBranding(parsed);
          setBrandingLoaded(true);
          if (parsed.faviconUrl) {
            let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
            if (!link) {
              link = document.createElement('link');
              link.rel = 'icon';
              document.head.appendChild(link);
            }
            link.href = parsed.faviconUrl;
          }
        }
      }
    } catch {
      // ignore invalid cache
    }

    const loadBranding = () => {
      adminFetch<{
        branding?: {
          brandName?: string;
          logoLightUrl?: string;
          logoDarkUrl?: string;
          logoUrl?: string;
          faviconUrl?: string;
          hideBrandTextWhenLogoActive?: boolean;
        };
      }>('/registry/runtime')
        .then((res) => {
          if (cancelled || !res?.branding) return;
          const b = res.branding;
          const next = {
            brandName: b.brandName || 'Tool Sphere',
            ...(b.logoLightUrl ? { logoLightUrl: b.logoLightUrl } : {}),
            ...(b.logoDarkUrl ? { logoDarkUrl: b.logoDarkUrl } : {}),
            ...(b.logoUrl ? { logoUrl: b.logoUrl } : {}),
            ...(b.faviconUrl ? { faviconUrl: b.faviconUrl } : {}),
            hideBrandTextWhenLogoActive: Boolean(b.hideBrandTextWhenLogoActive),
          };
          setBranding(next);
          setBrandingLoaded(true);
          try {
            window.localStorage.setItem('ts_admin_branding_v1', JSON.stringify(next));
          } catch {
            // ignore storage quota errors
          }
          if (b.faviconUrl && typeof document !== 'undefined') {
            let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
            if (!link) {
              link = document.createElement('link');
              link.rel = 'icon';
              document.head.appendChild(link);
            }
            link.href = b.faviconUrl;
          }
        })
        .catch(() => {
          if (!cancelled) setBrandingLoaded(true);
        });
    };
    loadBranding();
    window.addEventListener('ts-branding-updated', loadBranding);
    return () => {
      cancelled = true;
      window.removeEventListener('ts-branding-updated', loadBranding);
    };
  }, []);

  const lightLogoSrc = branding.logoLightUrl || branding.logoUrl || '';
  const darkLogoSrc = branding.logoDarkUrl || branding.logoUrl || lightLogoSrc;
  const hasFullLogo = Boolean(lightLogoSrc || darkLogoSrc);
  const compactIconSrc = branding.faviconUrl || lightLogoSrc || darkLogoSrc;

  useEffect(() => {
    if (isLoginRoute) return;
    let cancelled = false;
    adminFetch<{ user: AdminSessionUser }>('/auth/admin/me')
      .then((data) => {
        if (!cancelled) setAdminUser(data.user);
        return adminFetch<{
          openTickets: number;
          security: { mfaBypass: boolean };
          storage: { configured: boolean };
        }>('/admin/overview').catch(() => null);
      })
      .then((ov) => {
        if (!cancelled && ov) {
          setAlerts({
            openTickets: ov.openTickets,
            mfaBypass: ov.security.mfaBypass,
            r2Configured: ov.storage.configured,
          });
        }
      })
      .catch(() => {
        if (!cancelled) setAdminUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname, isLoginRoute]);

  useEffect(() => {
    setDrawerOpen(false);
    setBellOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (
        e.key === '?' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setDrawerOpen(false);
        setBellOpen(false);
        setCmdOpen(false);
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleLogout = useCallback(async () => {
    setSigningOut(true);
    try {
      await adminFetch('/auth/admin/logout', { method: 'POST' });
    } catch {
      // Clear client state even if expired
    } finally {
      setAdminUser(null);
      setSigningOut(false);
      router.push('/login');
      router.refresh();
    }
  }, [router]);

  const activeNav = NAV_ITEMS.find((item) => (item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)));
  const pageTitle = pathname === '/profile' ? 'Profile & Security' : activeNav?.label ?? 'Overview';
  const attentionList = [
    alerts.openTickets > 0
      ? { label: `${alerts.openTickets} open support ticket(s)`, href: '/support', tone: 'signal' as const }
      : null,
    alerts.mfaBypass
      ? { label: 'ADMIN_BYPASS_MFA is enabled', href: '/profile', tone: 'signal' as const }
      : null,
    !alerts.r2Configured
      ? { label: 'R2 Object Storage not configured', href: '/monitoring', tone: 'neutral' as const }
      : null,
  ].filter((x): x is { label: string; href: string; tone: 'signal' | 'neutral' } => Boolean(x));

  if (isLoginRoute) {
    return (
      <ThemeProvider>
        <div className="flex min-h-screen flex-col text-[var(--text-primary)]">
          <header className="glass-header flex h-16 items-center justify-between px-4 md:px-6">
            <Link href="/" className="flex items-center gap-2.5 font-display text-base font-bold tracking-tight">
              {hasFullLogo ? (
                <>
                  {lightLogoSrc ? (
                    <img
                      src={lightLogoSrc}
                      alt={branding.brandName}
                      className="ts-logo-light h-8 w-auto max-w-[160px] object-contain"
                    />
                  ) : null}
                  {darkLogoSrc ? (
                    <img
                      src={darkLogoSrc}
                      alt={branding.brandName}
                      className="ts-logo-dark h-8 w-auto max-w-[160px] object-contain"
                    />
                  ) : null}
                </>
              ) : !brandingLoaded ? (
                <span className="h-8 w-28 animate-pulse rounded-lg bg-[var(--border)]/50" />
              ) : (
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#0071e7] font-mono text-xs font-bold text-white">
                  TS
                </span>
              )}
              {!hasFullLogo && brandingLoaded ? <span>{branding.brandName} · Admin</span> : null}
            </Link>
            <div className="w-44">
              <ThemeSegmented />
            </div>
          </header>
          <main className="flex flex-1 items-center justify-center px-4 py-10">{children}</main>
          <AdminToastHost />
        </div>
      </ThemeProvider>
    );
  }

  const renderSidebar = (isCompact: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-6">
        <div className={`flex items-center border-b border-hairline py-4 ${isCompact ? 'justify-center px-2' : 'justify-between px-5'}`}>
          <Link href="/" className="flex items-center gap-2.5 min-w-0" title={`${branding.brandName} Admin`}>
            {isCompact ? (
              compactIconSrc ? (
                <img
                  src={compactIconSrc}
                  alt={branding.brandName}
                  className="h-8 w-8 shrink-0 rounded-lg object-contain"
                />
              ) : !brandingLoaded ? (
                <span className="h-8 w-8 shrink-0 animate-pulse rounded-lg bg-[var(--border)]/50" />
              ) : (
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#0071e7] font-mono text-xs font-bold text-white shadow-xs">
                  TS
                </span>
              )
            ) : hasFullLogo ? (
              <div className="flex items-center gap-2.5 min-w-0">
                {lightLogoSrc ? (
                  <img
                    src={lightLogoSrc}
                    alt={branding.brandName}
                    className="ts-logo-light h-8 w-auto max-w-[155px] shrink-0 object-contain"
                  />
                ) : null}
                {darkLogoSrc ? (
                  <img
                    src={darkLogoSrc}
                    alt={branding.brandName}
                    className="ts-logo-dark h-8 w-auto max-w-[155px] shrink-0 object-contain"
                  />
                ) : null}
                {!branding.hideBrandTextWhenLogoActive ? (
                  <div className="leading-tight min-w-0">
                    <div className="truncate font-display text-sm font-bold tracking-tight text-ink-primary">
                      {branding.brandName}
                    </div>
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      Admin Ops
                    </div>
                  </div>
                ) : null}
              </div>
            ) : !brandingLoaded ? (
              <span className="h-8 w-32 animate-pulse rounded-lg bg-[var(--border)]/50" />
            ) : (
              <>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#0071e7] font-mono text-xs font-bold text-white shadow-xs">
                  TS
                </span>
                <div className="leading-tight">
                  <div className="font-display text-sm font-bold tracking-tight text-ink-primary">
                    {branding.brandName}
                  </div>
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    Admin Ops
                  </div>
                </div>
              </>
            )}
          </Link>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setDrawerOpen(false)}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-ink-muted hover:bg-inset hover:text-ink-primary lg:hidden"
          >
            ✕
          </button>
        </div>

        <nav aria-label="Admin navigation" className="space-y-5 px-2.5">
          {SECTIONS.map((section) => {
            const visibleItems = NAV_ITEMS.filter(
              (i) =>
                i.section === section &&
                (!i.roles || !adminUser?.roleCode || i.roles.includes(adminUser.roleCode)),
            );
            if (visibleItems.length === 0) return null;
            return (
              <div key={section} className="space-y-1">
                {!isCompact ? (
                  <div className="px-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    {section}
                  </div>
                ) : null}
                {visibleItems.map((item) => {
                const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                const badgeCount = item.badgeKey === 'openTickets' ? alerts.openTickets : 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={isCompact ? item.label : undefined}
                    className={`flex items-center rounded-xl py-2 text-sm font-medium transition-colors ${
                      isCompact ? 'justify-center px-2' : 'justify-between px-3'
                    } ${
                      active
                        ? 'bg-[#0071e7]/10 font-semibold text-[#0071e7] dark:bg-[#3B82F6]/20 dark:text-[#93C5FD]'
                        : 'text-ink-muted hover:bg-inset hover:text-ink-primary'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="shrink-0">{item.icon}</span>
                      {!isCompact ? <span>{item.label}</span> : null}
                    </span>
                    {!isCompact && badgeCount > 0 ? (
                      <span className="rounded-full bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {badgeCount}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
              </div>
            );
          })}
        </nav>
      </div>

      <div className={`space-y-3 border-t border-hairline ${isCompact ? 'p-2.5' : 'p-4'}`}>
        {!isCompact ? <ThemeSegmented /> : null}

        {adminUser ? (
          <div className={`rounded-xl border border-hairline bg-canvas ${isCompact ? 'p-2 text-center' : 'space-y-3 p-3'}`}>
            <Link href="/profile" className={`flex items-center ${isCompact ? 'justify-center' : 'gap-2.5'}`} title="Profile & MFA">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#0071e7] font-mono text-xs font-bold text-white">
                {getInitials(adminUser)}
              </span>
              {!isCompact ? (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-ink-primary">
                    {adminUser.displayName || 'Administrator'}
                  </div>
                  <div className="truncate font-mono text-[11px] text-ink-muted">{adminUser.email}</div>
                </div>
              ) : null}
            </Link>
            {!isCompact ? (
              <div className="flex items-center justify-between gap-2">
                <Badge tone={adminUser.mfaVerified ? 'teal' : 'signal'} className="text-[10px]">
                  {adminUser.mfaVerified ? 'MFA Active' : 'MFA Bypass'}
                </Badge>
                <Button size="sm" variant="secondary" onClick={() => void handleLogout()} disabled={signingOut}>
                  {signingOut ? '...' : 'Sign Out'}
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <Link href="/login" className="block">
            <Button size="sm" variant="primary" className="w-full">
              {isCompact ? 'In' : 'Admin Sign In'}
            </Button>
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <ThemeProvider>
      <div className="flex min-h-screen text-[var(--text-primary)]">
        <aside
          className={`glass-sidebar sticky top-0 hidden h-screen shrink-0 transition-[width] duration-200 lg:block ${
            collapsed ? 'w-[74px]' : 'w-64'
          }`}
        >
          {renderSidebar(collapsed)}
        </aside>

        {drawerOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
            <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
            <aside className="glass-sidebar relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
              {renderSidebar(false)}
            </aside>
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="glass-header sticky top-0 z-30 flex h-16 items-center justify-between gap-4 px-4 md:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setDrawerOpen(true)}
                className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-hairline bg-canvas text-ink-primary hover:bg-inset lg:hidden"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="4" x2="20" y1="6" y2="6" />
                  <line x1="4" x2="20" y1="12" y2="12" />
                  <line x1="4" x2="20" y1="18" y2="18" />
                </svg>
              </button>
              <button
                type="button"
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={() => setCollapsed((p) => !p)}
                className="hidden h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg border border-hairline bg-canvas text-ink-muted hover:text-ink-primary lg:grid"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect width="18" height="18" x="3" y="3" rx="2" />
                  <line x1="9" x2="9" y1="3" y2="21" />
                </svg>
              </button>
              <div className="min-w-0">
                <div className="hidden font-mono text-[10px] uppercase tracking-wider text-ink-muted sm:block">
                  Admin Console / {activeNav?.section ?? 'Account'}
                </div>
                <div className="truncate font-display text-base font-bold tracking-tight text-ink-primary">
                  {pageTitle}
                </div>
              </div>
            </div>

            <div className="relative flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-[#0071e7] hover:text-ink-primary"
                aria-label="Open command palette"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <span className="hidden sm:inline">Search</span>
                <kbd className="hidden rounded border border-hairline bg-inset px-1 font-mono text-[10px] sm:inline">⌘K</kbd>
              </button>

              <button
                type="button"
                aria-label="System alerts"
                onClick={() => setBellOpen((p) => !p)}
                className="relative grid h-8 w-8 cursor-pointer place-items-center rounded-lg border border-hairline bg-canvas text-ink-muted hover:text-ink-primary"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                {attentionList.length > 0 ? (
                  <span className="absolute -right-1 -top-1 grid h-4 min-w-[16px] place-items-center rounded-full bg-rose-500 px-1 font-mono text-[9px] font-bold text-white">
                    {attentionList.length}
                  </span>
                ) : null}
              </button>

              {bellOpen ? (
                <div className="absolute right-0 top-11 z-50 w-72 overflow-hidden rounded-xl border border-hairline bg-surface shadow-2xl">
                  <div className="border-b border-hairline px-3.5 py-2.5 text-xs font-bold text-ink-primary">
                    Attention Items ({attentionList.length})
                  </div>
                  {attentionList.length === 0 ? (
                    <div className="px-3.5 py-4 text-xs text-ink-muted">All systems look healthy.</div>
                  ) : (
                    <div className="divide-y divide-hairline">
                      {attentionList.map((a) => (
                        <Link
                          key={a.label}
                          href={a.href}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs hover:bg-inset"
                        >
                          <span className="text-ink-primary">{a.label}</span>
                          <Badge tone={a.tone}>{a.tone === 'signal' ? 'Action' : 'Info'}</Badge>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                title="Keyboard shortcuts (?)"
                aria-label="Keyboard shortcuts"
                className="hidden h-8 w-8 cursor-pointer place-items-center rounded-lg border border-hairline bg-canvas font-mono text-xs font-bold text-ink-muted transition-colors hover:border-[#0071e7] hover:text-ink-primary md:grid"
              >
                ?
              </button>

              {!adminUser ? (
                <Link href="/login">
                  <Button size="sm" variant="primary">
                    Sign In
                  </Button>
                </Link>
              ) : null}
            </div>
          </header>

          <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-6 md:py-8">{children}</main>
        </div>

        <AdminCommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
        <AdminShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
        <AdminIdleGuard active={Boolean(adminUser)} onTimeout={() => void handleLogout()} />
        <AdminToastHost />
      </div>
    </ThemeProvider>
  );
}
