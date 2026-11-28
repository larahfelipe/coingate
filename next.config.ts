import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    unoptimized: true,
  },
  redirects: async () => [
    {
      source: '/',
      destination: '/coins',
      permanent: true,
    },
    {
      source: '/coins',
      has: [{ type: 'query', key: 'id', value: '(?<id>[\\w.-]+)' }],
      destination: '/coins/:id',
      permanent: true,
    },
  ],
};

export default nextConfig;
