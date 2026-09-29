import type { Metadata } from 'next';

// Dev-only specimen page: keep it out of search results.
export const metadata: Metadata = {
  title: 'Kitchen sink — Tax Shoebox',
  robots: { index: false, follow: false },
};

export default function KitchenSinkLayout({ children }: { children: React.ReactNode }) {
  return children;
}
