'use client';

import { Badge, Button, ThemeProvider, useTheme } from '@toolsphere/ui';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminCommandPalette } from './AdminCommandPalette';
import { AdminShortcutsModal } from './AdminShortcutsModal';

interface AdminSessionUser {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly mfaVerified: boolean;
}

interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly section: 'Platform' | 'Content & Billing' | 'Operations';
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
    href: '/cms',
    label: 'CMS & SEO',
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
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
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
];

const SECTIONS: readonly NavItem['section'][] = ['Platform', 'Content & Billing', 'Operations'];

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
  const [signingOut, setSigningOut] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const isLoginRoute = pathname === '/login';

  useEffect(() => {
    if (isLoginRoute) return;
    let cancelled = false;
    adminFetch<{ user: AdminSessionUser }>('/auth/admin/me')
      .then((data) => {
        if (!cancelled) setAdminUser(data.user);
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
        setCmdOpen(false);
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await adminFetch('/auth/admin/logout', { method: 'POST' });
    } catch {
      // Ignore if session already expired
    } finally {
      setAdminUser(null);
      setSigningOut(false);
      router.push('/login');
      router.refresh();
    }
  }

  const activeNav = NAV_ITEMS.find((item) => (item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)));

  // Clean focused layout for /login
  if (isLoginRoute) {
    return (
      <ThemeProvider>
        <div className="flex min-h-screen flex-col bg-canvas text-ink-primary">
          <header className="flex h-16 items-center justify-between border-b border-hairline bg-surface px-4 md:px-6">
            <Link href="/" className="flex items-center gap-2.5 font-display text-base font-bold tracking-tight">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#2563EB] font-mono text-xs font-bold text-white">
                TS
              </span>
              <span>Tool Sphere · Admin</span>
            </Link>
            <div className="w-44">
              <ThemeSegmented />
            </div>
          </header>
          <main className="flex flex-1 items-center justify-center px-4 py-10">{children}</main>
        </div>
      </ThemeProvider>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#2563EB] font-mono text-xs font-bold text-white shadow-xs">
              TS
            </span>
            <div className="leading-tight">
              <div className="font-display text-sm font-bold tracking-tight text-ink-primary">Tool Sphere</div>
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                Admin Ops
              </div>
            </div>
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

        {/* Grouped Navigation */}
        <nav aria-label="Admin navigation" className="space-y-5 px-3">
          {SECTIONS.map((section) => (
            <div key={section} className="space-y-1">
              <div className="px-3 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                {section}
              </div>
              {NAV_ITEMS.filter((i) => i.section === section).map((item) => {
                const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#2563EB]/10 font-semibold text-[#2563EB] dark:bg-[#3B82F6]/20 dark:text-[#93C5FD]'
                        : 'text-ink-muted hover:bg-inset hover:text-ink-primary'
                    }`}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Profile & Theme Panel */}
      <div className="space-y-3 border-t border-hairline p-4">
        <ThemeSegmented />

        {adminUser ? (
          <div className="space-y-3 rounded-xl border border-hairline bg-canvas p-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#2563EB] font-mono text-xs font-bold text-white">
                {getInitials(adminUser)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-ink-primary">
                  {adminUser.displayName || 'Administrator'}
                </div>
                <div className="truncate font-mono text-[11px] text-ink-muted">{adminUser.email}</div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <Badge tone={adminUser.mfaVerified ? 'teal' : 'signal'} className="text-[10px]">
                {adminUser.mfaVerified ? 'MFA Active' : 'MFA Bypassed'}
              </Badge>
              <Button size="sm" variant="secondary" onClick={() => void handleLogout()} disabled={signingOut}>
                {signingOut ? '...' : 'Sign Out'}
              </Button>
            </div>
          </div>
        ) : (
          <Link href="/login" className="block">
            <Button size="sm" variant="primary" className="w-full">
              Admin Sign In
            </Button>
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <ThemeProvider>
      <div className="flex min-h-screen bg-canvas text-ink-primary">
        {/* Desktop Persistent Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-hairline bg-surface lg:block">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer Overlay */}
        {drawerOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 h-full w-72 max-w-[85vw] border-r border-hairline bg-surface shadow-2xl">
              {sidebarContent}
            </aside>
          </div>
        ) : null}

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Sticky Top Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-hairline bg-surface/90 px-4 backdrop-blur-md md:px-6">
            <div className="flex min-w-0 items-center gap-3">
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
              <div className="min-w-0">
                <div className="hidden font-mono text-[10px] uppercase tracking-wider text-ink-muted sm:block">
                  Admin Console / {activeNav?.section ?? 'Platform'}
                </div>
                <div className="truncate font-display text-base font-bold tracking-tight text-ink-primary">
                  {activeNav?.label ?? 'Overview'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-[#2563EB] hover:text-ink-primary"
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
                onClick={() => setShortcutsOpen(true)}
                title="Keyboard shortcuts (?)"
                aria-label="Keyboard shortcuts"
                className="hidden h-8 w-8 cursor-pointer place-items-center rounded-lg border border-hairline bg-canvas font-mono text-xs font-bold text-ink-muted transition-colors hover:border-[#2563EB] hover:text-ink-primary md:grid"
              >
                ?
              </button>
              <Badge tone="teal" className="hidden font-mono text-[10px] xl:inline-flex">
                RBAC + AUDIT LIVE
              </Badge>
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
      </div>
    </ThemeProvider>
  );
}
