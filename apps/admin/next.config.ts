import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@toolsphere/ui', '@toolsphere/tools', '@toolsphere/types', '@toolsphere/contracts'],
  poweredByHeader: false,
  async rewrites() {
    const upstream = process.env.API_UPSTREAM_URL?.replace(/\/$/, '');
    if (!upstream) return [];
    return [
      {
        source: '/api/v1/:path*',
        destination: `${upstream}/api/v1/:path*`,
      },
    ];
  },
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
            value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; object-src 'none';",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
