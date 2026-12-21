import { useEffect, useState } from 'react';
import { listReceipts } from '@/lib/receipts';
import { sumIncomeForYear } from '@/lib/income';
import { listBusinessTrips } from '@/lib/mileage';
import { supabase } from '@/lib/supabase';
import { computeScheduleC, ScheduleCSummary } from '@/lib/scheduleC';
import { ReceiptWithCategory } from '@/types/db';
import { useAuth } from './useAuth';

/**
 * Pull all the data the dashboard needs for a given tax year and run it
 * through the Schedule C summarizer. Refreshes when receipts or income
 * change via Realtime.
 */
export function useDashboard(year: number) {
  const { user } = useAuth();
  const [receipts, setReceipts] = useState<ReceiptWithCategory[]>([]);
  const [summary, setSummary] = useState<ScheduleCSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetch = async () => {
    try {
      const start = `${year}-01-01`;
      const end = `${year}-12-31`;

      const [yearReceipts, grossIncomeCents, businessTrips] = await Promise.all([
        listReceipts({ startDate: start, endDate: end }),
        sumIncomeForYear(year),
        listBusinessTrips(year),
      ]);

      setReceipts(yearReceipts);
      const result = computeScheduleC({
        year,
        receipts: yearReceipts,
        grossIncomeCents,
        businessTrips,
      });
      setSummary(result);
      setError(null);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    fetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  // Refresh when any underlying table changes
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`dashboard:${user.id}:${year}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'receipts',
          filter: `user_id=eq.${user.id}`,
        },
        () => fetch(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'income_entries',
          filter: `user_id=eq.${user.id}`,
        },
        () => fetch(),
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'mileage_trips',
          filter: `user_id=eq.${user.id}`,
        },
        () => fetch(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, year]);

  return { receipts, summary, loading, error, refetch: fetch };
}
