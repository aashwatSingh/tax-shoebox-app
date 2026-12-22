// =========================================================================
// process-receipt — request handler
// =========================================================================
// Pulls a receipt image from storage, runs it through Mindee OCR, writes the
// parsed fields back to the receipts row, and chains into categorize-receipt.
//
// Kept free of Deno globals and remote imports so it can be unit-tested;
// index.ts wires it to Deno.serve with a real Supabase client.
//
// Guards, in order:
//   1. Caller must be the receipt's owner or an internal service-role call.
//   2. A receipt already OCR'd ('done') is not re-run unless its owner
//      passes { force: true }. Internal callers cannot force.
//   3. Per-owner daily OCR cap (fails closed).
//   4. The 'processing' state is claimed atomically, so two concurrent
//      invocations can't both pay for OCR on the same receipt.
// Upstream and database errors are logged server-side; clients only ever
// see a generic message.
// =========================================================================

import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts';
import {
  authenticateCaller,
  canAccessReceipt,
  isOwnStoragePath,
  isUuid,
} from '../_shared/auth.ts';
import { consumeDailyQuota } from '../_shared/quota.ts';
import {
  type ParsedReceipt,
  normalizeVendor,
  parseMoneyToCents,
} from '../_shared/types.ts';

// Mindee's hosted "Expense Receipts" model. Returns structured JSON for
// vendor, total, tax, date, line items, and category. Pricing as of 2026:
// ~$0.01/page on the Pro plan, free tier covers ~250/month.
const MINDEE_ENDPOINT =
  'https://api.mindee.net/v1/products/mindee/expense_receipts/v5/predict';

// Stored on receipts.ocr_error (visible to the owner) and returned to callers.
export const OCR_FAILED_MESSAGE =
  "We couldn't read this receipt. Try again, or enter the details manually.";

export type ProcessReceiptDeps = {
  // deno-lint-ignore no-explicit-any
  admin: any;
  serviceRoleKey: string;
  mindeeApiKey: string;
  ocrDailyLimit: number;
  fetch?: typeof fetch;
  mindeeTimeoutMs?: number;
  /**
   * Keeps background work alive after the response is sent. Defaults to
   * Supabase's EdgeRuntime.waitUntil when it exists; without it the
   * background work is awaited before responding.
   */
  waitUntil?: ((promise: Promise<unknown>) => void) | null;
};

// Supabase's edge runtime global. Absent under plain Deno and in tests.
function edgeRuntimeWaitUntil(): ((promise: Promise<unknown>) => void) | null {
  // deno-lint-ignore no-explicit-any
  const rt = (globalThis as any).EdgeRuntime;
  return rt && typeof rt.waitUntil === 'function' ? (p) => rt.waitUntil(p) : null;
}

export function createProcessReceiptHandler(deps: ProcessReceiptDeps) {
  const { admin } = deps;
  const doFetch = deps.fetch ?? fetch;
  const mindeeTimeoutMs = deps.mindeeTimeoutMs ?? 30_000;
  const waitUntil = deps.waitUntil === undefined ? edgeRuntimeWaitUntil() : deps.waitUntil;

  return async function handle(req: Request): Promise<Response> {
    const cors = handleCors(req);
    if (cors) return cors;

    if (req.method !== 'POST') {
      return errorResponse('Method not allowed', 405);
    }

    const caller = await authenticateCaller(req, admin, deps.serviceRoleKey);
    if (!caller) return errorResponse('Unauthorized', 401);

    // deno-lint-ignore no-explicit-any
    let body: any;
    try {
      body = await req.json();
    } catch {
      return errorResponse('Invalid JSON body', 400);
    }
    const receiptId = body?.receipt_id;
    if (!isUuid(receiptId)) return errorResponse('Missing or invalid receipt_id', 400);

    // 1. Load the receipt and check the caller may act on it
    const { data: receipt, error: loadErr } = await admin
      .from('receipts')
      .select('*')
      .eq('id', receiptId)
      .maybeSingle();

    if (loadErr) {
      console.error('[process-receipt] receipt load failed', { receiptId, loadErr });
      return errorResponse('Could not load receipt', 500);
    }
    if (!receipt) return errorResponse('Receipt not found', 404);
    if (!canAccessReceipt(caller, receipt.user_id)) {
      return errorResponse('Forbidden', 403);
    }

    if (!receipt.image_path) {
      return errorResponse('Receipt has no image to process', 400);
    }
    // The owner can write image_path; without this a user could point it at
    // another user's file and have the service role read it for them.
    if (!isOwnStoragePath(receipt.image_path, receipt.user_id)) {
      console.error('[process-receipt] image_path outside owner folder', {
        receiptId,
        imagePath: receipt.image_path,
      });
      return errorResponse('Receipt image is invalid', 400);
    }

    // 2. Re-run guard. `force` only counts when the owner sends it.
    const forced = body?.force === true && caller.kind === 'user';
    if (!forced) {
      if (receipt.ocr_status === 'done') {
        return jsonResponse({ ok: true, receipt_id: receiptId, skipped: 'already_processed' });
      }
      if (receipt.ocr_status === 'processing') {
        return errorResponse('Receipt is already being processed', 409);
      }
      if (receipt.ocr_status === 'manual') {
        return errorResponse('Receipt was entered manually; send force to run OCR', 409);
      }
    }

    // 3. Daily OCR cap, charged to the receipt's owner
    const quota = await consumeDailyQuota(admin, receipt.user_id, 'ocr', deps.ocrDailyLimit);
    if (quota === 'error') {
      return errorResponse('Receipt processing is temporarily unavailable', 503);
    }
    if (quota === 'limited') {
      return errorResponse('Daily receipt processing limit reached. Try again tomorrow.', 429);
    }

    // 4. Claim the receipt. Without force, only a pending/failed receipt can
    //    move to 'processing', so a concurrent duplicate call gets 0 rows.
    let claim = admin
      .from('receipts')
      .update({ ocr_status: 'processing', ocr_error: null })
      .eq('id', receiptId);
    if (!forced) {
      claim = claim.or('ocr_status.is.null,ocr_status.in.(pending,failed)');
    }
    const { data: claimed, error: claimErr } = await claim.select('id');
    if (claimErr) {
      console.error('[process-receipt] claim failed', { receiptId, claimErr });
      return errorResponse('Could not start processing', 500);
    }
    if (!claimed || claimed.length === 0) {
      return errorResponse('Receipt is already being processed', 409);
    }

    // 5. Download the image bytes (Mindee's URL fetcher sometimes hits
    //    Supabase IP limits, so we POST the bytes instead of a signed URL)
    const { data: blob, error: dlErr } = await admin.storage
      .from('receipts')
      .download(receipt.image_path);

    if (dlErr || !blob) {
      return await fail(admin, receiptId, 'storage download failed', dlErr);
    }

    // 6. OCR
    let parsed: ParsedReceipt;
    try {
      parsed = await runMindee(doFetch, deps.mindeeApiKey, mindeeTimeoutMs, blob, receipt.image_path);
    } catch (e) {
      return await fail(admin, receiptId, 'OCR failed', e);
    }

    // 7. Write parsed fields back, but never over something the user typed.
    //    OCR can take 30 seconds, so check the row as it is now, not as it was
    //    when we started. `ocr_raw` always reflects the latest run.
    const { data: latest } = await admin
      .from('receipts')
      .select('vendor, total_cents, tax_cents, txn_date')
      .eq('id', receiptId)
      .maybeSingle();
    const current = latest ?? receipt;

    const updates: Record<string, unknown> = {
      ocr_status: 'done',
      ocr_provider: parsed.provider,
      ocr_raw: parsed.raw,
      ocr_error: null,
    };
    if (!current.vendor && parsed.vendor) {
      updates.vendor = parsed.vendor;
      updates.vendor_normalized = normalizeVendor(parsed.vendor);
    }
    if (current.total_cents == null && parsed.totalCents != null) updates.total_cents = parsed.totalCents;
    if (current.tax_cents == null && parsed.taxCents != null) updates.tax_cents = parsed.taxCents;
    if (!current.txn_date && parsed.txnDate) updates.txn_date = parsed.txnDate;
    if (parsed.currency) {
      updates.currency = parsed.currency;
    }

    const { error: updateErr } = await admin
      .from('receipts')
      .update(updates)
      .eq('id', receiptId);

    if (updateErr) {
      return await fail(admin, receiptId, 'receipt update failed', updateErr);
    }

    // 8. Persist line items (best-effort; failure here doesn't fail the request)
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
      const { error: delErr } = await admin
        .from('receipt_line_items')
        .delete()
        .eq('receipt_id', receiptId);
      const { error: insErr } = delErr
        ? { error: null }
        : await admin.from('receipt_line_items').insert(rows);
      if (delErr || insErr) {
        console.error('[process-receipt] line items write failed', {
          receiptId,
          delErr,
          insErr,
        });
      }
    }

    // 9. Chain into categorization. On Supabase it runs in the background via
    //    EdgeRuntime.waitUntil, so the client gets the OCR result fast and a
    //    Realtime update brings the category a second or two later — without
    //    waitUntil the runtime may kill the call once we respond. Elsewhere
    //    it's awaited. Either way a categorization failure never fails OCR.
    //    This is a service-role call, so categorize-receipt accepts it for
    //    any owner.
    const categorize = Promise.resolve()
      .then(() =>
        admin.functions.invoke('categorize-receipt', {
          body: { receipt_id: receiptId },
        }),
      )
      .then((result: { error?: unknown } | undefined) => {
        if (result?.error) {
          console.error('[process-receipt] categorize-receipt invoke failed', {
            receiptId,
            error: result.error,
          });
        }
      })
      .catch((error: unknown) => {
        console.error('[process-receipt] categorize-receipt invoke threw', { receiptId, error });
      });
    if (waitUntil) {
      waitUntil(categorize);
    } else {
      await categorize;
    }

    return jsonResponse({
      ok: true,
      receipt_id: receiptId,
      parsed: {
        vendor: parsed.vendor,
        totalCents: parsed.totalCents,
        txnDate: parsed.txnDate,
      },
    });
  };
}

// -------------------------------------------------------------------------
// Mindee provider implementation
// -------------------------------------------------------------------------
async function runMindee(
  doFetch: typeof fetch,
  apiKey: string,
  timeoutMs: number,
  blob: Blob,
  filename: string,
): Promise<ParsedReceipt> {
  if (!apiKey) {
    throw new Error('MINDEE_API_KEY not configured');
  }

  const form = new FormData();
  form.append('document', blob, filename.split('/').pop() ?? 'receipt.jpg');

  const resp = await doFetch(MINDEE_ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `Token ${apiKey}` },
    body: form,
    signal: AbortSignal.timeout(timeoutMs),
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
// Failure helper — logs the real cause server-side, marks the receipt
// failed with a generic message, and returns 502 to the caller.
// -------------------------------------------------------------------------
async function fail(
  // deno-lint-ignore no-explicit-any
  admin: any,
  receiptId: string,
  stage: string,
  cause: unknown,
): Promise<Response> {
  console.error(`[process-receipt] ${stage}`, { receiptId, cause });
  const { error } = await admin
    .from('receipts')
    .update({ ocr_status: 'failed', ocr_error: OCR_FAILED_MESSAGE })
    .eq('id', receiptId);
  if (error) {
    console.error('[process-receipt] could not mark receipt failed', { receiptId, error });
  }
  return errorResponse(OCR_FAILED_MESSAGE, 502);
}
