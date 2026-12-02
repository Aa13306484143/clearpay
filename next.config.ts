import type { NextConfig } from 'next';

const isStatic = process.env.STATIC_EXPORT === '1';

const nextConfig: NextConfig = {
  ...(isStatic
    ? {
        output: 'export',
        basePath: '/clearpay',
        trailingSlash: true,
      }
    : {}),
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
