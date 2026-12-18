import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

// Dev-only specimen page: keep it out of search results.
export const metadata: Metadata = {
  title: 'Kitchen sink — Tax Shoebox',
  robots: { index: false, follow: false },
};

export default function KitchenSinkLayout({ children }: { children: React.ReactNode }) {
  // Component showcase for development only; production serves a 404.
  if (process.env.NODE_ENV === 'production') notFound();
  return children;
}
