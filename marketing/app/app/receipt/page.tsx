import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingBlock } from '../../../src/product/bits';
import { ReviewView } from '../../../src/product/views/Review';

export const metadata: Metadata = { title: 'Review receipt' };

export default function ReviewPage() {
  // The view reads ?id= from the URL (useSearchParams).
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <ReviewView />
    </Suspense>
  );
}
