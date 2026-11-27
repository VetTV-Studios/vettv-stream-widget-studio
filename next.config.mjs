/** @type {import('next').NextConfig} */
// Browser-source safe: OBS / Upstream.so must be able to iframe every route.
// We set CSP frame-ancestors * and deliberately never send X-Frame-Options.
const embedHeaders = [
  { key: 'Content-Security-Policy', value: 'frame-ancestors *' },
  { key: 'Referrer-Policy', value: 'no-referrer-when-downgrade' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  async headers() {
    return [{ source: '/:path*', headers: embedHeaders }];
  },
};

export default nextConfig;
