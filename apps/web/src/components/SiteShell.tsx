'use client';

import { Button, ThemeProvider, useTheme } from '@toolsphere/ui';
import Link from 'next/link';
import React from 'react';
import { CookieConsent } from './CookieConsent';

function ThemeToggle() {
  const { mode, setMode } = useTheme();
  return (
    <div
      className="inline-flex overflow-hidden rounded-full border border-hairline bg-surface p-0.5"
      role="group"
      aria-label="Color theme"
    >
      {(['light', 'dark', 'system'] as const).map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => setMode(m)}
          className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize transition-colors duration-fast cursor-pointer ${
            mode === m ? 'bg-signal-btn text-signal-btn-ink' : 'text-ink-muted hover:text-ink-primary'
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
        <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/90 backdrop-blur-md shadow-[0_0.375rem_1.5rem_0_rgb(140_152_164_/_13%)]">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
            <Link href="/" className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
              <span
                aria-hidden="true"
                className="grid h-8 w-8 place-items-center rounded-lg bg-signal-btn text-signal-btn-ink font-mono text-sm font-bold"
              >
                TS
              </span>
              <span>Tool Sphere</span>
            </Link>

            <nav className="hidden items-center gap-6 text-[15px] font-medium text-ink-muted md:flex">
              <Link href="/" className="transition-colors hover:text-ink-primary">
                Tools
              </Link>
              <Link href="/pricing" className="transition-colors hover:text-ink-primary">
                Pricing
              </Link>
              <Link href="/dashboard" className="transition-colors hover:text-ink-primary">
                Workspace
              </Link>
            </nav>

            <div className="flex items-center gap-3">
              <ThemeToggle />
              <Link href="/auth">
                <Button variant="primary" size="sm">
                  Sign In
                </Button>
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-10 md:px-6">{children}</main>

        <footer className="border-t border-hairline bg-canvas py-8 text-sm text-ink-muted">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 md:px-6">
            <span>Tool Sphere (toolsphere.app) — Built for speed &amp; privacy.</span>
            <div className="flex flex-wrap gap-5">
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
