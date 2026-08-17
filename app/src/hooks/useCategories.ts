import { useEffect, useState } from 'react';
import { listCategories } from '@/lib/categories';
import { Category } from '@/types/db';

/**
 * Load the full category list. Cached in memory across screen mounts —
 * categories rarely change, so we refetch only when explicitly asked.
 */
let memoCache: Category[] | null = null;

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>(memoCache ?? []);
  const [loading, setLoading] = useState(memoCache === null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (memoCache !== null) return;
    listCategories()
      .then((data) => {
        memoCache = data;
        setCategories(data);
        setError(null);
      })
      .catch((e) => setError(e as Error))
      .finally(() => setLoading(false));
  }, []);

  return {
    categories,
    loading,
    error,
    refetch: async () => {
      const data = await listCategories();
      memoCache = data;
      setCategories(data);
    },
  };
}

/**
 * Look up a single category by ID from the in-memory cache (or null if
 * categories haven't loaded yet).
 */
export function getCachedCategory(id: string | null | undefined): Category | null {
  if (!id || !memoCache) return null;
  return memoCache.find((c) => c.id === id) ?? null;
}
