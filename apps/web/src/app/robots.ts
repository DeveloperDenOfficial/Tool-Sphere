import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://toolsphere.app';
  if (siteUrl !== 'https://toolsphere.app') {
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
