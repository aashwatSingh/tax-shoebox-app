import { useCallback, useEffect, useState } from 'react';
import { getLineItems, getReceipt } from '@/lib/receipts';
import { supabase } from '@/lib/supabase';
import { ReceiptLineItem, ReceiptWithCategory } from '@/types/db';

/**
 * Subscribe to a single receipt + its line items, with Realtime updates so
 * the detail screen reflects OCR completion in place.
 */
export function useReceipt(receiptId: string | null | undefined) {
  const [receipt, setReceipt] = useState<ReceiptWithCategory | null>(null);
  const [lineItems, setLineItems] = useState<ReceiptLineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    if (!receiptId) {
      setReceipt(null);
      setLineItems([]);
      setLoading(false);
      return;
    }
    try {
      const [r, li] = await Promise.all([
        getReceipt(receiptId),
        getLineItems(receiptId),
      ]);
      setReceipt(r);
      setLineItems(li);
      setError(null);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  }, [receiptId]);

  useEffect(() => {
    setLoading(true);
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (!receiptId) return;
    const channel = supabase
      .channel(`receipt:${receiptId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'receipts',
          filter: `id=eq.${receiptId}`,
        },
        () => fetchAll(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'receipt_line_items',
          filter: `receipt_id=eq.${receiptId}`,
        },
        () => fetchAll(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [receiptId, fetchAll]);

  return { receipt, lineItems, loading, error, refetch: fetchAll };
}
