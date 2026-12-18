import type { Metadata } from 'next';
import { ReviewView } from '../../../../src/product/views/Review';

export const metadata: Metadata = { title: 'Review receipt' };

export default function ReviewPage() {
  return <ReviewView />;
}
