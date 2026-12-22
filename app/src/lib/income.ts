import { fetchAll } from './fetchAll';
import { supabase } from './supabase';

export type IncomeEntry = {
  id: string;
  user_id: string;
  source_name: string;
  amount_cents: number;
  currency: string;
  received_date: string;
  source_type: '1099_nec' | '1099_k' | 'invoice' | 'cash' | 'other';
  notes: string | null;
  created_at: string;
};

export async function listIncome(opts?: {
  startDate?: string;
  endDate?: string;
}): Promise<IncomeEntry[]> {
  return fetchAll<IncomeEntry>((from, to) => {
    let query = supabase
      .from('income_entries')
      .select('*')
      .order('received_date', { ascending: false })
      .order('id');
    if (opts?.startDate) query = query.gte('received_date', opts.startDate);
    if (opts?.endDate) query = query.lte('received_date', opts.endDate);
    return query.range(from, to);
  });
}

export async function getIncome(id: string): Promise<IncomeEntry | null> {
  const { data, error } = await supabase
    .from('income_entries')
    .select('*')
    .eq('id', id)
    .single();
  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }
  return data as IncomeEntry;
}

export async function createIncome(opts: {
  userId: string;
  sourceName: string;
  amountCents: number;
  receivedDate: string;
  sourceType?: IncomeEntry['source_type'];
  notes?: string;
}): Promise<IncomeEntry> {
  const { data, error } = await supabase
    .from('income_entries')
    .insert({
      user_id: opts.userId,
      source_name: opts.sourceName,
      amount_cents: opts.amountCents,
      received_date: opts.receivedDate,
      source_type: opts.sourceType ?? 'invoice',
      notes: opts.notes ?? null,
    })
    .select('*')
    .single();
  if (error || !data) throw error ?? new Error('Failed to create income entry');
  return data as IncomeEntry;
}

export async function updateIncome(
  id: string,
  patch: Partial<{
    source_name: string;
    amount_cents: number;
    received_date: string;
    source_type: IncomeEntry['source_type'];
    notes: string | null;
  }>,
): Promise<void> {
  const { error } = await supabase
    .from('income_entries')
    .update(patch)
    .eq('id', id);
  if (error) throw error;
}

export async function deleteIncome(id: string): Promise<void> {
  const { error } = await supabase.from('income_entries').delete().eq('id', id);
  if (error) throw error;
}

/**
 * Sum income for a given year. Useful for dashboard year-to-date.
 */
export async function sumIncomeForYear(year: number): Promise<number> {
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;
  const entries = await listIncome({ startDate: start, endDate: end });
  return entries.reduce((sum, e) => sum + e.amount_cents, 0);
}
