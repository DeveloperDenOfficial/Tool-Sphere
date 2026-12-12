'use client';

import { Badge, Button, ThemeProvider, useTheme } from '@toolsphere/ui';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';

interface AdminSessionUser {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly mfaVerified: boolean;
}

const NAV_ITEMS = [
  { href: '/', label: 'Overview' },
  { href: '/registry', label: 'Registry' },
  { href: '/users', label: 'Users & Roles' },
  { href: '/cms', label: 'CMS & SEO' },
  { href: '/plans', label: 'Plans' },
  { href: '/support', label: 'Support' },
  { href: '/audit', label: 'Audit' },
] as const;

function ThemeCycleButton() {
  const { mode, setMode } = useTheme();
  const next = mode === 'light' ? 'dark' : mode === 'dark' ? 'system' : 'light';
  return (
    <Button size="sm" variant="secondary" onClick={() => setMode(next)}>
      Theme: {mode}
    </Button>
  );
}

export function AdminShell({ children }: { readonly children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [adminUser, setAdminUser] = useState<AdminSessionUser | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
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
  }, [pathname]);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await adminFetch('/auth/admin/logout', { method: 'POST' });
    } catch {
      // Clear client state even if session already expired
    } finally {
      setAdminUser(null);
      setSigningOut(false);
      router.push('/login');
      router.refresh();
    }
  }

  return (
    <ThemeProvider>
      <div className="min-h-screen bg-canvas text-ink-primary">
        <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
            <div className="flex items-center gap-3">
              <Link href="/" className="whitespace-nowrap font-display text-lg font-bold tracking-tight">
                Tool Sphere · Admin
              </Link>
              {adminUser ? (
                <Badge tone={adminUser.mfaVerified ? 'teal' : 'signal'} className="hidden sm:inline-flex">
                  {adminUser.mfaVerified ? 'MFA Active' : 'MFA Bypassed'}
                </Badge>
              ) : null}
            </div>

            <nav className="flex items-center gap-4 overflow-x-auto text-sm font-medium text-ink-muted">
              {NAV_ITEMS.map((item) => {
                const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`whitespace-nowrap transition-colors hover:text-ink-primary ${
                      active ? 'font-semibold text-[#2563EB]' : ''
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2.5">
              <ThemeCycleButton />
              {adminUser ? (
                <div className="flex items-center gap-2">
                  <span className="hidden max-w-[180px] truncate font-mono text-xs text-ink-muted lg:inline">
                    {adminUser.email}
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => void handleLogout()} disabled={signingOut}>
                    {signingOut ? 'Signing Out...' : 'Sign Out'}
                  </Button>
                </div>
              ) : (
                <Link href="/login">
                  <Button size="sm" variant="primary">
                    Sign In
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-8 md:px-6">{children}</main>
      </div>
    </ThemeProvider>
  );
}
