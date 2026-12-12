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
  new Set(["'self'", 'https://api.toolsphere.app', 'http://localhost:4000', apiOrigin].filter(Boolean)),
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
              `default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; frame-src https://challenges.cloudflare.com; connect-src ${connectSources}; frame-ancestors 'none'; base-uri 'self'; object-src 'none';`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
