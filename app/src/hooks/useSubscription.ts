import { useEffect, useState } from 'react';
import {
  EntitlementStatus,
  getEntitlement,
  initSubscriptions,
} from '@/lib/subscription';
import { supabase } from '@/lib/supabase';
import { useAuth } from './useAuth';

/**
 * App-wide subscription state. Initializes RevenueCat on mount, refreshes
 * whenever the underlying subscriptions row changes.
 */
export function useSubscription() {
  const { user } = useAuth();
  const [status, setStatus] = useState<EntitlementStatus>({ state: 'unknown' });
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const next = await getEntitlement();
      setStatus(next);
    } catch (e) {
      console.warn('Subscription refresh failed:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) return;
    initSubscriptions(user.id).then(refresh);
  }, [user]);

  // Realtime: refresh when our subscriptions row changes (webhook update)
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`subscriptions:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'subscriptions',
          filter: `user_id=eq.${user.id}`,
        },
        () => refresh(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  return { status, loading, refresh };
}
