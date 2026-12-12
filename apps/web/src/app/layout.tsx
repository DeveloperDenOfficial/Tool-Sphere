import { THEME_INIT_SCRIPT } from '@toolsphere/ui';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import React from 'react';
import { SiteShell } from '@/components/SiteShell';
import { fetchLiveCatalog, fetchRuntimeConfig } from '@/lib/publicCatalog';
import './globals.css';

const CANONICAL_HOSTS = new Set(['toolsphere.app', 'www.toolsphere.app']);

export async function generateMetadata(): Promise<Metadata> {
  const hdrs = await headers();
  const host = (hdrs.get('host') ?? '').split(':')[0]?.toLowerCase() ?? '';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://toolsphere.app';
  const runtime = await fetchRuntimeConfig();
  const seo = runtime.seo;
  const isProdCanonical =
    CANONICAL_HOSTS.has(host) && siteUrl === 'https://toolsphere.app' && seo.robotsAllowIndexing;

  return {
    title: {
      default: seo.siteTitleDefault,
      template: seo.titleTemplate,
    },
    description: seo.metaDescription,
    metadataBase: new URL(seo.canonicalDomain || siteUrl),
    ...(seo.ogImageUrl
      ? {
          openGraph: {
            images: [{ url: seo.ogImageUrl }],
          },
          twitter: {
            card: 'summary_large_image',
            ...(seo.twitterHandle ? { site: seo.twitterHandle } : {}),
            images: [seo.ogImageUrl],
          },
        }
      : {}),
    ...(seo.googleSiteVerification || seo.bingSiteVerification
      ? {
          verification: {
            ...(seo.googleSiteVerification ? { google: seo.googleSiteVerification } : {}),
            ...(seo.bingSiteVerification
              ? { other: { 'msvalidate.01': seo.bingSiteVerification } }
              : {}),
          },
        }
      : {}),
    ...(runtime.branding.faviconUrl ? { icons: { icon: runtime.branding.faviconUrl } } : {}),
    ...(!isProdCanonical ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function RootLayout({ children }: { readonly children: React.ReactNode }) {
  const [runtime, catalog] = await Promise.all([
    fetchRuntimeConfig(),
    fetchLiveCatalog(),
  ]);
  return (
    <html
      lang="en"
      data-theme="system"
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <SiteShell
          runtimeVars={runtime.variables}
          branding={runtime.branding}
          languages={runtime.languages}
          announcements={runtime.announcements}
          tools={catalog.tools}
        >
          {children}
        </SiteShell>
      </body>
    </html>
  );
}
