// The API returns at most 1,000 rows per request (max_rows in
// supabase/config.toml) and says nothing about the rest. A total added up from
// one request would quietly leave money out, so totals must read every page.

export const PAGE_SIZE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/**
 * Reads every row of a query, one page at a time. The query needs a stable
 * order (end with a unique column) or rows can move between pages.
 */
export async function fetchAll<T>(readPage: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await readPage(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE_SIZE) return rows;
  }
}
