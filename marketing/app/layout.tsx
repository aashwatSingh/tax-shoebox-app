import type { Metadata } from 'next';
import { Inter_Tight } from 'next/font/google';
import './globals.css';

const interTight = Inter_Tight({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-inter-tight',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Tax Shoebox — The careful way to keep your receipts',
  description:
    "Year-round receipt capture for 1099 workers and small landlords. Photograph receipts as you go, get a clean Schedule C summary in January.",
  metadataBase: new URL('https://taxshoebox.com'),
  openGraph: {
    title: 'Tax Shoebox',
    description:
      "Year-round receipt capture for 1099 workers. Photograph receipts as you go, get a clean Schedule C summary in January.",
    url: 'https://taxshoebox.com',
    siteName: 'Tax Shoebox',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Tax Shoebox',
    description:
      'The careful way to keep your receipts. Year-round, ready in January.',
  },
  icons: {
    icon: '/favicon.svg',
  },
};

export const viewport = {
  themeColor: '#fdfbfa',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={interTight.variable}>
      <body>{children}</body>
    </html>
  );
}
