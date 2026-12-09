import { LAUNCH_CATEGORIES, LAUNCH_TOOLS } from '@toolsphere/tools';
import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://toolsphere.app';
  if (siteUrl !== 'https://toolsphere.app') {
    return [];
  }
  const base = 'https://toolsphere.app';
  const now = new Date();

  const indexableCategories = LAUNCH_CATEGORIES.filter((cat) => {
    const count = LAUNCH_TOOLS.filter((t) => t.categorySlug === cat.slug).length;
    return count >= cat.minToolsToShow;
  });

  return [
    { url: base, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/pricing`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    ...indexableCategories.map((c) => ({
      url: `${base}/category/${c.slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...LAUNCH_TOOLS.map((t) => ({
      url: `${base}/tools/${t.slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.9,
    })),
  ];
}
