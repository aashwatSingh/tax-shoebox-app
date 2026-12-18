import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingBlock } from '../../../src/product/bits';
import { ReceiptsView } from '../../../src/product/views/Receipts';

export const metadata: Metadata = { title: 'Receipts' };

export default function ReceiptsPage() {
  // The view reads its filters from the URL (useSearchParams).
  return (
    <Suspense fallback={<LoadingBlock rows={8} />}>
      <ReceiptsView />
    </Suspense>
  );
}
