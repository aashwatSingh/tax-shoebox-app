import { useCallback, useEffect, useState } from 'react';
import { listIncome, IncomeEntry } from '@/lib/income';
import { supabase } from '@/lib/supabase';
import { useAuth } from './useAuth';

export function useIncome(opts: { year?: number } = {}) {
  const { user } = useAuth();
  const [entries, setEntries] = useState<IncomeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    try {
      const filter = opts.year
        ? {
            startDate: `${opts.year}-01-01`,
            endDate: `${opts.year}-12-31`,
          }
        : undefined;
      const data = await listIncome(filter);
      setEntries(data);
      setError(null);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.year]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`income:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'income_entries',
          filter: `user_id=eq.${user.id}`,
        },
        () => refetch(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, refetch]);

  return { entries, loading, error, refetch };
}
