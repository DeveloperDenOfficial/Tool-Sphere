import type { NextConfig } from 'next';

const isProdCanonical = process.env.NEXT_PUBLIC_SITE_URL === 'https://toolsphere.app';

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
    if (isProdCanonical) return [];
    return [
      {
        source: '/(.*)',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }],
      },
    ];
  },
};

export default nextConfig;
