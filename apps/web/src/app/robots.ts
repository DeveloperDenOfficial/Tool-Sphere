import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/tools/', '/category/', '/pricing'],
      disallow: ['/dashboard', '/auth', '/api/'],
    },
    sitemap: 'https://toolsphere.app/sitemap.xml',
  };
}
