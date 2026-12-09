'use client';

import { Button, ThemeProvider, useTheme } from '@toolsphere/ui';
import Link from 'next/link';
import React from 'react';
import { CookieConsent } from './CookieConsent';

function ThemeToggle() {
  const { mode, setMode } = useTheme();
  return (
    <div
      className="inline-flex overflow-hidden rounded-sm border border-hairline bg-surface"
      role="group"
      aria-label="Color theme"
    >
      {(['light', 'dark', 'system'] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => setMode(m)}
          className={`px-2 py-1 text-xs font-medium capitalize transition-colors duration-fast cursor-pointer ${
            mode === m ? 'bg-ink-primary text-canvas' : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          {m}
        </button>
      ))}
    </div>
  );
}

export function SiteShell({ children }: { readonly children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <div className="min-h-screen bg-canvas text-ink-primary">
        <header className="sticky top-0 z-20 border-b border-hairline bg-canvas">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5">
            <Link href="/" className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight">
              <span
                aria-hidden="true"
                className="grid h-5 w-5 place-items-center rounded-sm border border-ink-primary"
              >
                <span className="h-2 w-2 rounded-full bg-signal" />
              </span>
              <span>Tool Sphere</span>
            </Link>

            <nav className="hidden items-center gap-5 text-sm font-medium text-ink-muted sm:flex">
              <Link href="/" className="hover:text-ink-primary">
                Tools
              </Link>
              <Link href="/pricing" className="hover:text-ink-primary">
                Pricing
              </Link>
              <Link href="/dashboard" className="hover:text-ink-primary">
                Workspace
              </Link>
            </nav>

            <div className="flex items-center gap-2.5">
              <ThemeToggle />
              <Link href="/auth">
                <Button variant="secondary" size="sm">
                  Sign In
                </Button>
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>

        <footer className="border-t border-hairline bg-canvas py-6 text-xs text-ink-muted">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5">
            <span>Tool Sphere (toolsphere.app) — Precision Workbench Utilities</span>
            <div className="flex flex-wrap gap-4">
              <Link href="/pricing" className="hover:text-ink-primary">
                Pricing
              </Link>
              <Link href="/legal/terms" className="hover:text-ink-primary">
                Terms
              </Link>
              <Link href="/legal/privacy" className="hover:text-ink-primary">
                Privacy
              </Link>
              <Link href="/legal/cookies" className="hover:text-ink-primary">
                Cookies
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
        <CookieConsent />
      </div>
    </ThemeProvider>
  );
}
