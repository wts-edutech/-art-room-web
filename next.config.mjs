import { setupDevPlatform } from '@cloudflare/next-on-pages/next-dev';

// Here we use the next-dev module to configure Next.js dev server 
// to have access to Cloudflare bindings defined in wrangler.toml
if (process.env.NODE_ENV === 'development') {
  await setupDevPlatform();
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['192.168.72.125', 'localhost', '127.0.0.1'],
  devIndicators: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(), geolocation=()',
          },
        ],
      },
      {
        source: '/(images|uploads|arttoy|fonts)/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/(artroom-logo\\.png|wts-emblem-official\\.png|hero-3d-art\\.jpg|favicon\\.ico)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=86400',
          },
        ],
      },
      {
        source: '/api/auth/(.*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-store, no-cache, must-revalidate',
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/auth/thaid/:action(status|login|callback)',
        destination: '/api/auth/guest?thaid=:action',
      },
      {
        source: '/ideas/:id((?!new|detail).+)',
        destination: '/ideas/detail?id=:id',
      },
      {
        source: '/materials/:id((?!m3|m4|detail).+)',
        destination: '/materials/detail?id=:id',
      },
      {
        source: '/materials/m3/:id((?!detail).+)',
        destination: '/materials/m3/detail?id=:id',
      },
      {
        source: '/materials/m4/:id((?!detail).+)',
        destination: '/materials/m4/detail?id=:id',
      },
    ];
  },
};

export default nextConfig;
