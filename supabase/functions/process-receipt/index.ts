// =========================================================================
// process-receipt
// =========================================================================
// Triggered after a receipt image is uploaded. Pulls the image from storage,
// runs it through an OCR provider, writes the parsed fields back to the
// receipts row, and chains into categorize-receipt.
//
// Invoked from the client right after upload:
//   supabase.functions.invoke('process-receipt', { body: { receipt_id } })
// The receipt's owner may pass { force: true } to re-run OCR on a receipt
// that already finished.
//
// All env vars are set via:
//   supabase secrets set MINDEE_API_KEY=... OCR_DAILY_LIMIT=...
//
// The logic lives in handler.ts so it can be tested without Deno.
// =========================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { createProcessReceiptHandler } from './handler.ts';
import { DEFAULT_OCR_DAILY_LIMIT, readLimit } from '../_shared/quota.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Service-role client bypasses RLS. The handler verifies the caller and
// checks receipt ownership before using it.
const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(
  createProcessReceiptHandler({
    admin,
    serviceRoleKey: SERVICE_ROLE_KEY,
    mindeeApiKey: Deno.env.get('MINDEE_API_KEY') ?? '',
    ocrDailyLimit: readLimit(Deno.env.get('OCR_DAILY_LIMIT'), DEFAULT_OCR_DAILY_LIMIT),
  }),
);
