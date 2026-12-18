import type { Metadata } from 'next';
import { OverviewView } from '../../src/product/views/Overview';

export const metadata: Metadata = { title: 'Overview' };

export default function OverviewPage() {
  return <OverviewView />;
}
