import type { Metadata } from 'next';
import { ExportView } from '../../../src/product/views/Export';

export const metadata: Metadata = { title: 'Export' };

export default function ExportPage() {
  return <ExportView />;
}
