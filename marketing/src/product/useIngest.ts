'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { useToast } from '../design/Toast';
import { ingestFiles } from '../lib/demo/ingest.ts';
import { receiptHref } from './links';
import type { Receipt, ReceiptSource } from '../lib/ledger/types.ts';

/** Adds files as receipts and says what happened, with a Review shortcut. */
export function useIngest() {
  const toast = useToast();
  const router = useRouter();

  return useCallback(
    async (files: File[], source: ReceiptSource): Promise<Receipt[]> => {
      if (files.length === 0) return [];
      const { added, rejected } = await ingestFiles(files, source);
      if (added.length) {
        toast.show(added.length === 1 ? 'Receipt added. It needs a quick look.' : `${added.length} receipts added.`, {
          actionLabel: 'Review',
          onAction: () => router.push(receiptHref(added[0].id)),
        });
      }
      if (rejected.length) {
        const more = rejected.length > 1 ? ` (and ${rejected.length - 1} more)` : '';
        toast.show(`Couldn't add ${rejected[0].name}: ${rejected[0].reason}${more}.`, { variant: 'error' });
      }
      return added;
    },
    [toast, router],
  );
}
