import { supabase } from './supabase';
import {
  Receipt,
  ReceiptWithCategory,
  ReceiptLineItem,
} from '@/types/db';
import { fetchAll } from './fetchAll';
import { normalizeVendor } from './format';

/**
 * Create a new receipt row in the 'pending' state, before the image upload
 * so we have an ID to use in the storage path.
 */
export async function createReceipt(opts: {
  userId: string;
  source?: 'camera' | 'gallery' | 'email_forward' | 'gmail_sync';
}): Promise<Receipt> {
  const { data, error } = await supabase
    .from('receipts')
    .insert({
      user_id: opts.userId,
      source: opts.source ?? 'camera',
      ocr_status: 'pending',
    })
    .select('*')
    .single();
  if (error || !data) throw error ?? new Error('Failed to create receipt');
  return data as Receipt;
}

/**
 * Update the receipt with image paths after upload, then trigger OCR.
 */
export async function attachImageAndProcess(opts: {
  receiptId: string;
  imagePath: string;
  thumbnailPath: string;
}): Promise<void> {
  const { error: updErr } = await supabase
    .from('receipts')
    .update({
      image_path: opts.imagePath,
      thumbnail_path: opts.thumbnailPath,
      ocr_status: 'pending',
    })
    .eq('id', opts.receiptId);
  if (updErr) throw updErr;

  // Fire the Edge Function. We deliberately don't await the OCR result —
  // it'll arrive via Realtime subscription. We just need to know we
  // queued it successfully.
  const { error: fnErr } = await supabase.functions.invoke('process-receipt', {
    body: { receipt_id: opts.receiptId },
  });
  if (fnErr) {
    // Log but don't throw — the user can manually retry from the detail screen
    console.warn('process-receipt invoke failed:', fnErr);
  }
}

/**
 * Receipts for the home screen and the yearly totals, newest first. Without a
 * limit this returns every match, however many pages that takes.
 */
export async function listReceipts(opts: {
  limit?: number;
  startDate?: string; // YYYY-MM-DD
  endDate?: string;
  categoryId?: string;
} = {}): Promise<ReceiptWithCategory[]> {
  const matching = () => {
    let query = supabase
      .from('receipts_with_category')
      .select('*')
      .order('txn_date', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .order('id');
    if (opts.startDate) query = query.gte('txn_date', opts.startDate);
    if (opts.endDate) query = query.lte('txn_date', opts.endDate);
    if (opts.categoryId) query = query.eq('category_id', opts.categoryId);
    return query;
  };

  if (opts.limit) {
    const { data, error } = await matching().limit(opts.limit);
    if (error) throw error;
    return (data ?? []) as ReceiptWithCategory[];
  }
  return fetchAll<ReceiptWithCategory>((from, to) => matching().range(from, to));
}

/**
 * Get a single receipt by ID.
 */
export async function getReceipt(id: string): Promise<ReceiptWithCategory | null> {
  const { data, error } = await supabase
    .from('receipts_with_category')
    .select('*')
    .eq('id', id)
    .single();
  if (error) {
    if (error.code === 'PGRST116') return null; // not found
    throw error;
  }
  return data as ReceiptWithCategory;
}

/**
 * Get line items for a receipt.
 */
export async function getLineItems(
  receiptId: string,
): Promise<ReceiptLineItem[]> {
  const { data, error } = await supabase
    .from('receipt_line_items')
    .select('*')
    .eq('receipt_id', receiptId)
    .order('ordering', { ascending: true });
  if (error) throw error;
  return (data ?? []) as ReceiptLineItem[];
}

/**
 * Update a receipt's editable fields. Includes vendor normalization so the
 * cache lookups stay consistent.
 */
export async function updateReceipt(
  id: string,
  patch: Partial<{
    vendor: string;
    total_cents: number | null;
    tax_cents: number | null;
    txn_date: string | null;
    category_id: string | null;
    notes: string | null;
    is_business: boolean;
    currency: string;
  }>,
): Promise<void> {
  const update: Record<string, unknown> = { ...patch };
  if ('vendor' in patch && patch.vendor != null) {
    update.vendor_normalized = normalizeVendor(patch.vendor);
  }
  const { error } = await supabase.from('receipts').update(update).eq('id', id);
  if (error) throw error;
}

/**
 * Delete a receipt. Storage cleanup happens separately because RLS doesn't
 * cascade to storage objects.
 */
export async function deleteReceipt(id: string): Promise<void> {
  const { error } = await supabase.from('receipts').delete().eq('id', id);
  if (error) throw error;
}

/**
 * Re-trigger OCR on a receipt that failed or got stuck. The server moves the
 * status itself. Setting it to 'pending' here would let a second scan start
 * while one is running, and would leave the receipt stuck if the call failed.
 */
export async function retryOcr(receiptId: string): Promise<void> {
  const { error } = await supabase.functions.invoke('process-receipt', {
    body: { receipt_id: receiptId },
  });
  if (error) throw error;
}

/**
 * When a user manually picks a different category, save it both on the
 * receipt and as a personal vendor-cache override so future receipts from
 * the same vendor get categorized the same way automatically.
 */
export async function setCategoryWithLearning(opts: {
  receiptId: string;
  userId: string;
  categoryId: string;
  vendor: string | null;
}): Promise<void> {
  const updates = updateReceipt(opts.receiptId, {
    category_id: opts.categoryId,
  });

  // Train the user-specific vendor cache (idempotent upsert). We wrap
  // in Promise.resolve so Promise.all accepts the Supabase query builder,
  // which is a Thenable but not a full Promise.
  let train: Promise<unknown> = Promise.resolve();
  if (opts.vendor) {
    const vendorNorm = normalizeVendor(opts.vendor);
    if (vendorNorm) {
      train = Promise.resolve(
        supabase
          .from('vendor_cache')
          .upsert(
            {
              user_id: opts.userId,
              vendor_normalized: vendorNorm,
              vendor_display: opts.vendor,
              category_id: opts.categoryId,
              confidence: 1.0,
              source: 'user',
            },
            { onConflict: 'user_id,vendor_normalized' },
          ),
      );
    }
  }

  await Promise.all([updates, train]);
}
