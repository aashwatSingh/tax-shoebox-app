import type { Receipt } from '@/types/db';

// A scan normally ends in 'done' or 'failed'. If the server never got the
// request, or stopped halfway, the receipt stays 'pending' or 'processing' and
// nothing else will move it, so after a while the app offers a retry.
const PENDING_LIMIT_MS = 2 * 60_000;
// The server refuses to take over a running scan for 5 minutes
// (STALE_CLAIM_MS in process-receipt). The extra minute allows for a phone
// whose clock is a little off.
const PROCESSING_LIMIT_MS = 6 * 60_000;

export type ScanState = 'idle' | 'reading' | 'needs_retry' | 'needs_details';

/** What the receipt screen should show about the scan. */
export function scanState(
  receipt: Pick<Receipt, 'ocr_status' | 'updated_at' | 'image_path'>,
  now: number,
): ScanState {
  const { ocr_status: status } = receipt;
  if (status === 'done' || status === 'manual') return 'idle';
  if (status !== 'failed') {
    const limit = status === 'pending' ? PENDING_LIMIT_MS : PROCESSING_LIMIT_MS;
    if (now - Date.parse(receipt.updated_at) < limit) return 'reading';
  }
  // Without a photo there is nothing to scan again.
  return receipt.image_path ? 'needs_retry' : 'needs_details';
}
