import { THEME_INIT_SCRIPT } from '@toolsphere/ui';
import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { headers } from 'next/headers';
import React from 'react';
import { SiteShell } from '@/components/SiteShell';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const interHeading = Inter({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

const CANONICAL_HOSTS = new Set(['toolsphere.app', 'www.toolsphere.app']);

export async function generateMetadata(): Promise<Metadata> {
  const hdrs = await headers();
  const host = (hdrs.get('host') ?? '').split(':')[0]?.toLowerCase() ?? '';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://toolsphere.app';
  const isProdCanonical = CANONICAL_HOSTS.has(host) && siteUrl === 'https://toolsphere.app';

  return {
    title: {
      default: 'Tool Sphere — Precision Online Utilities',
      template: '%s · Tool Sphere',
    },
    description:
      'Fast, private, browser-first developer, PDF, image, text, calculator, and SEO utilities.',
    metadataBase: new URL(siteUrl),
    ...(!isProdCanonical ? { robots: { index: false, follow: false } } : {}),
  };
}

export default function RootLayout({ children }: { readonly children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="system"
      suppressHydrationWarning
      className={`${interHeading.variable} ${inter.variable} ${jetbrains.variable}`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
