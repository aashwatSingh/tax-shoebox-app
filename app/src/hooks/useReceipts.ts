import { useCallback, useEffect, useRef, useState } from 'react';
import { listReceipts } from '@/lib/receipts';
import { supabase } from '@/lib/supabase';
import { ReceiptWithCategory } from '@/types/db';
import { useAuth } from './useAuth';

type Filters = {
  startDate?: string;
  endDate?: string;
  categoryId?: string;
};

/**
 * Subscribe to the user's receipts list with live Realtime updates.
 *
 * When the OCR Edge Function finishes processing a receipt, the row is
 * updated in Postgres which triggers a Realtime broadcast. We refetch on
 * any change rather than reconciling the diff manually — simpler and
 * receipts mutate rarely.
 */
export function useReceipts(filters: Filters = {}) {
  const { user } = useAuth();
  const [receipts, setReceipts] = useState<ReceiptWithCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Stable filter ref to avoid resubscribing on every render
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const refetch = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const data = await listReceipts(filtersRef.current);
      setReceipts(data);
      setError(null);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial load + reload when filters change
  useEffect(() => {
    refetch();
  }, [refetch, filters.startDate, filters.endDate, filters.categoryId]);

  // Realtime subscription to the user's receipts
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`receipts:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'receipts',
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          // Naive but cheap: just refetch. Receipts pages are <100 rows.
          refetch();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, refetch]);

  return {
    receipts,
    loading,
    refreshing,
    error,
    refetch: () => refetch(true),
  };
}
