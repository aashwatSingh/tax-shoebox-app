import type { Metadata } from 'next';
import { CaptureView } from '../../../src/product/views/Capture';

export const metadata: Metadata = { title: 'Add receipts' };

export default function CapturePage() {
  return <CaptureView />;
}
