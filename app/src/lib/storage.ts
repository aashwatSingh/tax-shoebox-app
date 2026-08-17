import { supabase } from './supabase';
import { readFileAsArrayBuffer } from './imageProcessing';

const RECEIPTS_BUCKET = 'receipts';

/**
 * Build the canonical storage path for a receipt image.
 * The first segment MUST be the user_id — the storage RLS policy in
 * 0002_storage_buckets.sql enforces this with `(storage.foldername(name))[1]`.
 */
export function receiptStoragePath(
  userId: string,
  receiptId: string,
  ext = 'jpg',
  variant: 'full' | 'thumb' = 'full',
): string {
  const suffix = variant === 'thumb' ? '_thumb' : '';
  return `${userId}/${receiptId}${suffix}.${ext}`;
}

/**
 * Upload a local image file to the receipts bucket.
 * Returns the storage path (NOT a URL — use signedUrl for that).
 */
export async function uploadReceiptImage(opts: {
  userId: string;
  receiptId: string;
  localUri: string;
  contentType?: string;
  variant?: 'full' | 'thumb';
}): Promise<string> {
  const path = receiptStoragePath(
    opts.userId,
    opts.receiptId,
    'jpg',
    opts.variant ?? 'full',
  );
  const buffer = await readFileAsArrayBuffer(opts.localUri);

  const { error } = await supabase.storage
    .from(RECEIPTS_BUCKET)
    .upload(path, buffer, {
      contentType: opts.contentType ?? 'image/jpeg',
      cacheControl: '3600',
      upsert: true,
    });

  if (error) throw error;
  return path;
}

/**
 * Generate a short-lived signed URL for displaying a private receipt image.
 * Default TTL is 5 minutes — re-fetch if the URL appears stale.
 */
export async function getSignedUrl(
  path: string,
  ttlSeconds = 300,
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(RECEIPTS_BUCKET)
    .createSignedUrl(path, ttlSeconds);
  if (error || !data) throw error ?? new Error('No signed URL returned');
  return data.signedUrl;
}

/**
 * Delete a receipt image from storage. Used when a user deletes a receipt.
 */
export async function deleteReceiptImage(path: string): Promise<void> {
  const { error } = await supabase.storage.from(RECEIPTS_BUCKET).remove([path]);
  if (error) throw error;
}
