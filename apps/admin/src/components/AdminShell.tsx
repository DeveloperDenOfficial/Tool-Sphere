'use client';

import { Badge, Button, ThemeProvider, useTheme } from '@toolsphere/ui';
import Link from 'next/link';
import React from 'react';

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
  return (
    <ThemeProvider>
      <div className="min-h-screen bg-canvas text-ink-primary">
        <header className="sticky top-0 z-20 border-b border-hairline bg-canvas">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5">
            <div className="flex items-center gap-3">
              <Link href="/" className="font-display text-base font-bold tracking-tight">
                Tool Sphere · Admin
              </Link>
              <Badge tone="teal" className="hidden sm:inline-flex">
                MFA Enforced
              </Badge>
            </div>

            <nav className="flex items-center gap-4 overflow-x-auto text-sm font-medium text-ink-muted">
              <Link href="/" className="hover:text-ink-primary">
                Overview
              </Link>
              <Link href="/registry" className="hover:text-ink-primary">
                Registry
              </Link>
              <Link href="/cms" className="hover:text-ink-primary">
                CMS
              </Link>
              <Link href="/plans" className="hover:text-ink-primary">
                Plans
              </Link>
              <Link href="/audit" className="hover:text-ink-primary">
                Audit
              </Link>
            </nav>

            <div className="flex items-center gap-2">
              <ThemeCycleButton />
              <Link href="/login">
                <Button size="sm" variant="secondary">
                  MFA Login
                </Button>
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
      </div>
    </ThemeProvider>
  );
}
