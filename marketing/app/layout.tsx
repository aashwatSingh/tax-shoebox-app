import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { isDemoSite } from '../src/site';
import './globals.css';

const DESCRIPTION =
  'A web app for 1099 workers and small landlords. Drop in, paste, snap or forward receipts and get them read and filed on the right Schedule C line.';

const SITE_URL = isDemoSite ? 'https://aashwatsingh.github.io/tax-shoebox/' : 'https://taxshoebox.com';

export const metadata: Metadata = {
  title: 'Tax Shoebox — Receipts, sorted',
  description: DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  openGraph: {
    title: 'Tax Shoebox — Receipts, sorted',
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: 'Tax Shoebox',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Tax Shoebox — Receipts, sorted',
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f3ef' },
    { media: '(prefers-color-scheme: dark)', color: '#15100c' },
  ],
};

/**
 * Applies a saved light/dark choice before first paint so the page never
 * flashes the wrong theme. With no saved choice the CSS follows the
 * system preference on its own. Must stay tiny and dependency-free.
 */
const THEME_INIT = `(function(){try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light'){document.documentElement.setAttribute('data-theme',t)}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
