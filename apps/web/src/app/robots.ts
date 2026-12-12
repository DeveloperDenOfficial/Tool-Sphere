import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { fetchRuntimeConfig } from '@/lib/publicCatalog';

export const dynamic = 'force-dynamic';

const CANONICAL_HOSTS = new Set(['toolsphere.app', 'www.toolsphere.app']);

export default async function robots(): Promise<MetadataRoute.Robots> {
  const hdrs = await headers();
  const host = (hdrs.get('host') ?? '').split(':')[0]?.toLowerCase() ?? '';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? '';
  const runtime = await fetchRuntimeConfig();
  const seo = runtime.seo;

  if (!CANONICAL_HOSTS.has(host) || siteUrl !== 'https://toolsphere.app' || !seo.robotsAllowIndexing) {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
    };
  }

  const disallowPaths = seo.robotsExtraDisallow
    .split(/\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/tools/', '/category/', '/pricing', '/legal/'],
      disallow: disallowPaths.length > 0 ? disallowPaths : ['/dashboard', '/auth', '/api/'],
    },
    sitemap: `${(seo.canonicalDomain || 'https://toolsphere.app').replace(/\/$/, '')}/sitemap.xml`,
  };
}
