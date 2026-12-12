import type { NextConfig } from 'next';

const isProdCanonical = process.env.NEXT_PUBLIC_SITE_URL === 'https://toolsphere.app';

const nextConfig: NextConfig = {
  transpilePackages: ['@toolsphere/ui', '@toolsphere/tools', '@toolsphere/types', '@toolsphere/contracts'],
  poweredByHeader: false,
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
