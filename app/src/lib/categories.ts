import { supabase } from './supabase';
import { Category } from '@/types/db';

/**
 * List all categories visible to the current user (system defaults +
 * their own custom categories). Sorted by Schedule C line number then
 * alphabetically.
 */
export async function listCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('schedule_c_line', { ascending: true, nullsFirst: false })
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Category[];
}

/**
 * Group categories alphabetically (or by something else) for the picker UI.
 * For now we return them in the natural order from listCategories.
 */
export function searchCategories(
  categories: Category[],
  query: string,
): Category[] {
  const q = query.trim().toLowerCase();
  if (!q) return categories;
  return categories.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      (c.schedule_c_line ?? '').includes(q) ||
      (c.description ?? '').toLowerCase().includes(q),
  );
}
