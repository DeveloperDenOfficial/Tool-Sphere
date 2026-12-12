import { LAUNCH_CATEGORIES, LAUNCH_TOOLS } from '@toolsphere/tools';
import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';

export const dynamic = 'force-dynamic';

const CANONICAL_HOSTS = new Set(['toolsphere.app', 'www.toolsphere.app']);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const hdrs = await headers();
  const host = (hdrs.get('host') ?? '').split(':')[0]?.toLowerCase() ?? '';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? '';

  if (!CANONICAL_HOSTS.has(host) || siteUrl !== 'https://toolsphere.app') {
    return [];
  }

  const base = 'https://toolsphere.app';

  const indexableCategories = LAUNCH_CATEGORIES.filter((cat) => {
    const count = LAUNCH_TOOLS.filter((t) => t.categorySlug === cat.slug).length;
    return count >= cat.minToolsToShow;
  });

  // Omit artificial lastModified timestamps until DB-backed updatedAt is authoritative
  return [
    { url: base, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/pricing`, changeFrequency: 'weekly', priority: 0.7 },
    ...indexableCategories.map((c) => ({
      url: `${base}/category/${c.slug}`,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...LAUNCH_TOOLS.map((t) => ({
      url: `${base}/tools/${t.slug}`,
      changeFrequency: 'weekly' as const,
      priority: 0.9,
    })),
  ];
}
