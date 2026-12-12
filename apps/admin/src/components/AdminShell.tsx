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
        <header className="sticky top-0 z-40 border-b border-hairline bg-canvas/90 backdrop-blur-md shadow-[0_0.375rem_1.5rem_0_rgb(140_152_164_/_13%)]">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
            <div className="flex items-center gap-3">
              <Link href="/" className="text-lg font-bold tracking-tight">
                Tool Sphere · Admin
              </Link>
              <Badge tone="teal" className="hidden sm:inline-flex">
                MFA Enforced
              </Badge>
            </div>

            <nav className="flex items-center gap-5 overflow-x-auto text-sm font-medium text-ink-muted">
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

            <div className="flex items-center gap-2.5">
              <ThemeCycleButton />
              <Link href="/login">
                <Button size="sm" variant="primary">
                  MFA Login
                </Button>
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-10 md:px-6">{children}</main>
      </div>
    </ThemeProvider>
  );
}
