import type { Metadata } from 'next';
import './globals.css';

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
  themeColor: '#F5F1E8',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
