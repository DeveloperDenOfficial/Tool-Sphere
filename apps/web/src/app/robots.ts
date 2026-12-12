import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';

export const dynamic = 'force-dynamic';

const CANONICAL_HOSTS = new Set(['toolsphere.app', 'www.toolsphere.app']);

export default async function robots(): Promise<MetadataRoute.Robots> {
  const hdrs = await headers();
  const host = (hdrs.get('host') ?? '').split(':')[0]?.toLowerCase() ?? '';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? '';

  if (!CANONICAL_HOSTS.has(host) || siteUrl !== 'https://toolsphere.app') {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
    };
  }

  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/tools/', '/category/', '/pricing', '/legal/'],
      disallow: ['/dashboard', '/auth', '/api/'],
    },
    sitemap: 'https://toolsphere.app/sitemap.xml',
  };
}
