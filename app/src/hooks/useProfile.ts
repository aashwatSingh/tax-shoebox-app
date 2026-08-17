import { useCallback, useEffect, useState } from 'react';
import { Profile } from '@/types/db';
import { getProfile, updateProfile } from '@/lib/profile';
import { supabase } from '@/lib/supabase';
import { useAuth } from './useAuth';

export function useProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refetch = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const p = await getProfile(user.id);
      setProfile(p);
      setError(null);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  // Realtime: keep profile in sync with server-side updates (e.g. from
  // the email-address RPC that touches profile fields)
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`profile:${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${user.id}`,
        },
        () => refetch(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, refetch]);

  const update = useCallback(
    async (patch: Parameters<typeof updateProfile>[1]) => {
      if (!user) return;
      // Optimistic local update
      setProfile((p) => (p ? { ...p, ...patch } as Profile : p));
      try {
        await updateProfile(user.id, patch);
      } catch (e) {
        // Roll back on error
        await refetch();
        throw e;
      }
    },
    [user, refetch],
  );

  return { profile, loading, error, update, refetch };
}
