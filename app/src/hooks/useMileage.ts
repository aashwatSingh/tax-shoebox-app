import { useCallback, useEffect, useState } from 'react';
import { listTrips, MileageTrip } from '@/lib/mileage';
import {
  isMileageTrackingEnabled,
  startMileageTracking,
  stopMileageTracking,
} from '@/lib/locationTracking';
import { supabase } from '@/lib/supabase';
import { useAuth } from './useAuth';

export function useTrips(opts?: {
  unclassifiedOnly?: boolean;
  startDate?: string;
  endDate?: string;
}) {
  const { user } = useAuth();
  const [trips, setTrips] = useState<MileageTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    try {
      const data = await listTrips(opts);
      setTrips(data);
      setError(null);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts?.unclassifiedOnly, opts?.startDate, opts?.endDate]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`trips:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'mileage_trips',
          filter: `user_id=eq.${user.id}`,
        },
        () => refetch(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, refetch]);

  return { trips, loading, error, refetch };
}

/**
 * Toggle mileage tracking on/off and reflect current state.
 */
export function useMileageTracking() {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const v = await isMileageTrackingEnabled();
      setEnabled(v);
    } catch {
      setEnabled(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const enable = useCallback(async () => {
    setWorking(true);
    try {
      const result = await startMileageTracking();
      await refresh();
      return result;
    } finally {
      setWorking(false);
    }
  }, [refresh]);

  const disable = useCallback(async () => {
    setWorking(true);
    try {
      await stopMileageTracking();
      await refresh();
    } finally {
      setWorking(false);
    }
  }, [refresh]);

  return { enabled, loading, working, enable, disable, refresh };
}
