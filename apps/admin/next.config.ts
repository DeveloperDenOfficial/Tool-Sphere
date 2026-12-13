import type { NextConfig } from 'next';

const apiOrigin = (() => {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw) return 'https://api.toolsphere.app';
  try {
    return new URL(raw).origin;
  } catch {
    return '';
  }
})();

const connectSources = Array.from(
  new Set(
    [
      "'self'",
      'https://api.toolsphere.app',
      'https://api.cloudinary.com',
      'http://localhost:4000',
      apiOrigin,
    ].filter(Boolean),
  ),
).join(' ');

function parseApprovedOrigin(raw?: string): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

const imgSources = Array.from(
  new Set(
    [
      "'self'",
      'data:',
      'blob:',
      'https://toolsphere.app',
      'https://res.cloudinary.com',
      parseApprovedOrigin(process.env.R2_PUBLIC_URL),
      parseApprovedOrigin(process.env.NEXT_PUBLIC_ASSET_ORIGIN),
      parseApprovedOrigin(process.env.NEXT_PUBLIC_SITE_URL),
    ].filter((v): v is string => Boolean(v)),
  ),
).join(' ');

const nextConfig: NextConfig = {
  transpilePackages: ['@toolsphere/ui', '@toolsphere/tools', '@toolsphere/types', '@toolsphere/contracts'],
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          {
            key: 'Content-Security-Policy',
            value:
              `default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src ${imgSources}; frame-src https://challenges.cloudflare.com; connect-src ${connectSources}; frame-ancestors 'none'; base-uri 'self'; object-src 'none';`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
