// =========================================================================
// process-receipt
// =========================================================================
// Triggered after a receipt image is uploaded. Pulls the image from storage,
// runs it through an OCR provider, writes the parsed fields back to the
// receipts row, and chains into categorize-receipt.
//
// Invoked from the client right after upload:
//   supabase.functions.invoke('process-receipt', { body: { receipt_id } })
//
// All env vars are set via:
//   supabase secrets set MINDEE_API_KEY=... ANTHROPIC_API_KEY=...
// =========================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { handleCors, errorResponse, jsonResponse } from '../_shared/cors.ts';
import {
  ParsedReceipt,
  normalizeVendor,
  parseMoneyToCents,
} from '../_shared/types.ts';

const MINDEE_API_KEY = Deno.env.get('MINDEE_API_KEY') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Mindee's hosted "Expense Receipts" model. Returns structured JSON for
// vendor, total, tax, date, line items, and category. Pricing as of 2026:
// ~$0.01/page on the Pro plan, free tier covers ~250/month.
const MINDEE_ENDPOINT =
  'https://api.mindee.net/v1/products/mindee/expense_receipts/v5/predict';

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  if (req.method !== 'POST') {
    return errorResponse('Method not allowed', 405);
  }

  let receiptId: string;
  try {
    const body = await req.json();
    receiptId = body.receipt_id;
    if (!receiptId) return errorResponse('Missing receipt_id', 400);
  } catch {
    return errorResponse('Invalid JSON body', 400);
  }

  // Service-role client bypasses RLS — we trust the function's auth check
  // (Supabase verifies the JWT before routing here).
  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // 1. Load the receipt row (and verify it exists)
  const { data: receipt, error: loadErr } = await admin
    .from('receipts')
    .select('*')
    .eq('id', receiptId)
    .single();

  if (loadErr || !receipt) {
    return errorResponse('Receipt not found', 404, loadErr?.message);
  }

  if (!receipt.image_path) {
    return errorResponse('Receipt has no image to process', 400);
  }

  // 2. Mark as processing so the UI can show a spinner
  await admin
    .from('receipts')
    .update({ ocr_status: 'processing', ocr_error: null })
    .eq('id', receiptId);

  // 3. Generate a short-lived signed URL for Mindee to fetch the image
  //    (or download bytes ourselves and POST as multipart — we use bytes
  //    here because Mindee's URL fetcher sometimes hits Supabase IP limits)
  const { data: blob, error: dlErr } = await admin.storage
    .from('receipts')
    .download(receipt.image_path);

  if (dlErr || !blob) {
    return await fail(admin, receiptId, `Storage download failed: ${dlErr?.message}`);
  }

  // 4. Call OCR provider
  let parsed: ParsedReceipt;
  try {
    parsed = await runMindee(blob, receipt.image_path);
  } catch (e) {
    return await fail(admin, receiptId, `OCR failed: ${(e as Error).message}`);
  }

  // 5. Write parsed fields back. We don't overwrite fields the user has
  //    already edited (vendor, total, txn_date) — pessimistic but safer.
  //    The original `ocr_raw` always reflects the latest run.
  const updates: Record<string, unknown> = {
    ocr_status: 'done',
    ocr_provider: parsed.provider,
    ocr_raw: parsed.raw,
    ocr_error: null,
  };

  if (!receipt.vendor && parsed.vendor) {
    updates.vendor = parsed.vendor;
    updates.vendor_normalized = normalizeVendor(parsed.vendor);
  }
  if (receipt.total_cents == null && parsed.totalCents != null) {
    updates.total_cents = parsed.totalCents;
  }
  if (receipt.tax_cents == null && parsed.taxCents != null) {
    updates.tax_cents = parsed.taxCents;
  }
  if (!receipt.txn_date && parsed.txnDate) {
    updates.txn_date = parsed.txnDate;
  }
  if (parsed.currency) {
    updates.currency = parsed.currency;
  }

  const { error: updateErr } = await admin
    .from('receipts')
    .update(updates)
    .eq('id', receiptId);

  if (updateErr) {
    return await fail(admin, receiptId, `Update failed: ${updateErr.message}`);
  }

  // 6. Persist line items (best-effort; failure here doesn't fail the request)
  if (parsed.lineItems.length > 0) {
    const rows = parsed.lineItems.map((li, i) => ({
      receipt_id: receiptId,
      user_id: receipt.user_id,
      description: li.description,
      quantity: li.quantity,
      unit_price_cents: li.unitPriceCents,
      total_cents: li.totalCents,
      ordering: i,
    }));
    // Replace any prior line items for this receipt
    await admin.from('receipt_line_items').delete().eq('receipt_id', receiptId);
    await admin.from('receipt_line_items').insert(rows);
  }

  // 7. Fire-and-forget categorization. We don't await it — the client gets
  //    the OCR result fast, and a Realtime update will arrive when category
  //    is set a second or two later.
  void admin.functions.invoke('categorize-receipt', {
    body: { receipt_id: receiptId },
  });

  return jsonResponse({
    ok: true,
    receipt_id: receiptId,
    parsed: {
      vendor: parsed.vendor,
      totalCents: parsed.totalCents,
      txnDate: parsed.txnDate,
    },
  });
});

// -------------------------------------------------------------------------
// Mindee provider implementation
// -------------------------------------------------------------------------
async function runMindee(blob: Blob, filename: string): Promise<ParsedReceipt> {
  if (!MINDEE_API_KEY) {
    throw new Error('MINDEE_API_KEY not configured');
  }

  const form = new FormData();
  form.append('document', blob, filename.split('/').pop() ?? 'receipt.jpg');

  const resp = await fetch(MINDEE_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Token ${MINDEE_API_KEY}` },
    body: form,
  });

  if (!resp.ok) {
    const txt = await resp.text();
    throw new Error(`Mindee ${resp.status}: ${txt.slice(0, 200)}`);
  }

  const json = await resp.json();
  const pred = json?.document?.inference?.prediction ?? {};

  const vendor: string | null =
    pred?.supplier_name?.value ?? null;

  // Mindee returns a value as a number for totals, may be null for blurry receipts
  const totalCents = parseMoneyToCents(pred?.total_amount?.value ?? null);
  const taxCents = parseMoneyToCents(
    Array.isArray(pred?.taxes) && pred.taxes.length > 0
      ? pred.taxes.reduce(
          (sum: number, t: { value?: number }) => sum + (t.value ?? 0),
          0,
        )
      : null,
  );

  const txnDate: string | null =
    pred?.date?.value ?? null;

  const currency: string | null =
    pred?.locale?.currency ?? null;

  const lineItems = (Array.isArray(pred?.line_items) ? pred.line_items : []).map(
    (li: {
      description?: string;
      quantity?: number;
      unit_price?: number;
      total_amount?: number;
    }) => ({
      description: li.description ?? '',
      quantity: li.quantity ?? null,
      unitPriceCents: parseMoneyToCents(li.unit_price ?? null),
      totalCents: parseMoneyToCents(li.total_amount ?? 0) ?? 0,
    }),
  );

  // Mindee's overall confidence is a weighted average of field confidences.
  // We just take the supplier_name confidence as a proxy.
  const confidence: number | null =
    typeof pred?.supplier_name?.confidence === 'number'
      ? pred.supplier_name.confidence
      : null;

  return {
    vendor,
    totalCents,
    taxCents,
    currency,
    txnDate,
    lineItems,
    raw: pred,
    provider: 'mindee',
    confidence,
  };
}

// -------------------------------------------------------------------------
// Failure helper - marks receipt as failed and returns 500
// -------------------------------------------------------------------------
async function fail(
  // deno-lint-ignore no-explicit-any
  admin: any,
  receiptId: string,
  message: string,
): Promise<Response> {
  await admin
    .from('receipts')
    .update({ ocr_status: 'failed', ocr_error: message })
    .eq('id', receiptId);
  return errorResponse(message, 500);
}
