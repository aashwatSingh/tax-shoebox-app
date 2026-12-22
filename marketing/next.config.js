const isDev = process.env.NODE_ENV === 'development';

// Baseline CSP without nonces (Next.js docs, "Without Nonces"). Nonces would
// force every page to render per request; these pages are static. Next's
// own inline bootstrap scripts and the theme-init script in app/layout.tsx
// need 'unsafe-inline'. Dev additionally needs 'unsafe-eval' for React's
// error overlay, and can't upgrade localhost to https.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
];

// DEMO_SITE_PATH=/tax-shoebox builds a static copy for GitHub Pages, which has
// no server: no response headers, and no waitlist form (a server action).
const demoSitePath = process.env.DEMO_SITE_PATH;

/** @type {import('next').NextConfig} */
const demoSite = {
  output: 'export',
  basePath: demoSitePath,
  trailingSlash: true,
  env: { NEXT_PUBLIC_DEMO_SITE: 'true' },
  turbopack: {
    resolveAlias: { '@/components/Closing': './components/Closing.demo.tsx' },
  },
};

/** @type {import('next').NextConfig} */
const server = {
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

module.exports = { reactStrictMode: true, ...(demoSitePath ? demoSite : server) };
