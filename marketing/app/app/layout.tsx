import type { Metadata, Viewport } from 'next';
import { AppShell } from '../../src/product/AppShell';

export const metadata: Metadata = {
  title: { template: '%s · Tax Shoebox', default: 'Tax Shoebox' },
  // The app is personal; keep it out of search results.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  // Lets the tab bar and top bar pad around the notch and home indicator.
  viewportFit: 'cover',
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
