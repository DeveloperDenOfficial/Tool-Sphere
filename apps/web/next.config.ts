import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@toolsphere/ui', '@toolsphere/tools', '@toolsphere/types', '@toolsphere/contracts'],
  poweredByHeader: false,
};

export default nextConfig;
