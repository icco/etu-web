import type { NextConfig } from 'next'

const REPORT_URI = 'https://reportd.natwelch.com/report/etu-web'
const REPORTING_URI = 'https://reportd.natwelch.com/reporting/etu-web'

const reportingHeaders = [
  {
    key: 'NEL',
    value: JSON.stringify({
      report_to: 'default',
      max_age: 2592000,
      include_subdomains: true,
    }),
  },
  {
    key: 'Report-To',
    value: JSON.stringify({
      group: 'default',
      max_age: 10886400,
      endpoints: [{ url: REPORT_URI }],
      include_subdomains: true,
    }),
  },
  {
    key: 'Reporting-Endpoints',
    value: `default="${REPORTING_URI}"`,
  },
]

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
]

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  reactStrictMode: true,
  // Pin Turbopack's workspace root so a stray lockfile higher up the tree
  // (e.g. an accidental ~/yarn.lock) can't trick it into picking the wrong
  // directory. https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopack#root-directory
  turbopack: {
    root: __dirname,
  },
  experimental: {
    serverActions: {
      // Increased to support image uploads (base64 adds ~33% overhead)
      // 10MB body allows ~7MB images after encoding
      bodySizeLimit: '10mb',
    },
  },
  images: {
    loader: 'custom',
    loaderFile: './lib/image-loader.ts',
    remotePatterns: [
      { protocol: 'https', hostname: 'images.natwelch.com', pathname: '/etu/**' },
    ],
    qualities: [50, 75, 90],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [...reportingHeaders, ...securityHeaders],
      },
    ]
  },
}

export default nextConfig
