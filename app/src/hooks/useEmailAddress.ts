import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

type EmailAddress = {
  shortId: string;
  fullAddress: string;
};

/**
 * Fetch (or lazily create) the user's email forwarding address.
 *
 * The first call triggers an upsert via the ensure_email_address RPC; once
 * created, subsequent calls just read.
 */
export function useEmailAddress() {
  const [address, setAddress] = useState<EmailAddress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { data, error } = await supabase
          .rpc('ensure_email_address')
          .single<{ short_id: string; full_address: string }>();
        if (cancelled) return;
        if (error) {
          setError(error);
        } else if (data) {
          setAddress({
            shortId: data.short_id,
            fullAddress: data.full_address,
          });
        }
      } catch (e) {
        if (!cancelled) setError(e as Error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return { address, loading, error };
}
