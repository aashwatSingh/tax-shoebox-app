// =========================================================================
// inbound-email
// =========================================================================
// Postmark inbound webhook handler. Receives a JSON payload representing an
// email forwarded to <user-id>@inbound.<domain>, looks up the user by their
// short_id, and creates a receipt.
//
// Two paths:
//   A. Email has a PDF/image attachment → save to storage, run through
//      process-receipt (Mindee OCR) just like a camera capture.
//   B. No attachment → run the body through the vendor parsers in
//      _shared/emailParsers.ts. If we can extract data, create the receipt
//      directly with ocr_status='manual' (no Mindee call needed).
//
// Postmark webhook configuration:
//   https://postmarkapp.com/developer/user-guide/inbound/parse-an-email
//   - Set up an inbound stream
//   - Configure the inbound forward URL to point at this function
//   - Add Authorization header `Bearer ${POSTMARK_WEBHOOK_AUTH}`
//   - Configure MX records for inbound.<your-domain> per Postmark docs
//
// We verify the bearer token rather than IP allowlisting because edge
// function infra rotates IPs.
// =========================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { handleCors, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { parseEmail } from '../_shared/emailParsers.ts';
import { normalizeVendor } from '../_shared/types.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const WEBHOOK_AUTH = Deno.env.get('POSTMARK_WEBHOOK_AUTH') ?? '';

// Postmark inbound payload shape (subset we care about)
type PostmarkInbound = {
  From: string;
  FromName?: string;
  FromFull?: { Email: string; Name: string };
  To: string;
  ToFull?: Array<{ Email: string; Name: string }>;
  Subject: string;
  TextBody: string;
  HtmlBody: string;
  Date: string;
  MessageID: string;
  Attachments?: Array<{
    Name: string;
    Content: string; // base64
    ContentType: string;
    ContentLength: number;
  }>;
};

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  if (req.method !== 'POST') {
    return errorResponse('Method not allowed', 405);
  }

  // Auth
  const auth = req.headers.get('authorization') ?? '';
  if (!WEBHOOK_AUTH || auth !== `Bearer ${WEBHOOK_AUTH}`) {
    return errorResponse('Unauthorized', 401);
  }

  let payload: PostmarkInbound;
  try {
    payload = await req.json();
  } catch {
    return errorResponse('Invalid JSON', 400);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  // 1. Resolve recipient → user_id
  const recipient = payload.ToFull?.[0]?.Email ?? payload.To;
  if (!recipient) return errorResponse('No recipient', 400);

  const shortId = extractShortId(recipient);
  if (!shortId) {
    console.warn(`Inbound email to unrecognized address: ${recipient}`);
    return jsonResponse({ ok: true, ignored: 'unknown_address' });
  }

  const { data: address, error: addrErr } = await admin
    .from('email_addresses')
    .select('user_id, is_active')
    .eq('short_id', shortId)
    .maybeSingle();

  if (addrErr || !address || !address.is_active) {
    console.warn(`No active address for short_id=${shortId}`);
    return jsonResponse({ ok: true, ignored: 'inactive_address' });
  }

  const userId = address.user_id;
  const receivedAt = parseEmailDate(payload.Date) ?? new Date();

  // 2. Branch: attachment vs body parsing
  const imageAttachment = pickImageAttachment(payload.Attachments ?? []);

  if (imageAttachment) {
    return await handleAttachmentPath(admin, userId, payload, imageAttachment);
  } else {
    return await handleBodyParsePath(admin, userId, payload, receivedAt);
  }
});

// -------------------------------------------------------------------------
// Attachment path: PDF or image attachment → run through Mindee
// -------------------------------------------------------------------------
async function handleAttachmentPath(
  // deno-lint-ignore no-explicit-any
  admin: any,
  userId: string,
  payload: PostmarkInbound,
  attachment: NonNullable<PostmarkInbound['Attachments']>[number],
): Promise<Response> {
  // Create receipt row
  const { data: receipt, error: createErr } = await admin
    .from('receipts')
    .insert({
      user_id: userId,
      source: 'email_forward',
      ocr_status: 'pending',
      notes: `Forwarded from email: ${payload.Subject}`,
    })
    .select('*')
    .single();

  if (createErr || !receipt) {
    return errorResponse('Failed to create receipt', 500, createErr?.message);
  }

  // Decode attachment and upload to storage
  const ext = guessExtension(attachment.ContentType, attachment.Name);
  const path = `${userId}/${receipt.id}.${ext}`;
  const bytes = base64ToBytes(attachment.Content);

  const { error: upErr } = await admin.storage
    .from('receipts')
    .upload(path, bytes, {
      contentType: attachment.ContentType,
      cacheControl: '3600',
      upsert: false,
    });

  if (upErr) {
    return errorResponse('Storage upload failed', 500, upErr.message);
  }

  await admin.from('receipts').update({ image_path: path }).eq('id', receipt.id);

  // Hand off to OCR pipeline
  const { error: invokeErr } = await admin.functions.invoke('process-receipt', {
    body: { receipt_id: receipt.id },
  });

  if (invokeErr) {
    console.warn('process-receipt invoke failed:', invokeErr);
  }

  return jsonResponse({
    ok: true,
    receipt_id: receipt.id,
    path: 'attachment',
  });
}

// -------------------------------------------------------------------------
// Body parse path: no attachment → extract from email body via parsers
// -------------------------------------------------------------------------
async function handleBodyParsePath(
  // deno-lint-ignore no-explicit-any
  admin: any,
  userId: string,
  payload: PostmarkInbound,
  receivedAt: Date,
): Promise<Response> {
  const fromEmail =
    payload.FromFull?.Email ?? payload.From;
  const fromName = payload.FromFull?.Name ?? payload.FromName;
  const fromFull = fromName ? `${fromName} <${fromEmail}>` : fromEmail;

  const parsed = parseEmail({
    fromEmail: fromFull,
    subject: payload.Subject ?? '',
    textBody: payload.TextBody ?? '',
    htmlBody: payload.HtmlBody ?? '',
    receivedAt,
  });

  if (!parsed || !parsed.totalCents) {
    // Couldn't extract a useful total. Still create the receipt as 'failed'
    // so the user can see the email arrived and fix it manually — losing
    // a forwarded receipt silently is worse than asking the user to help.
    const { data: receipt } = await admin
      .from('receipts')
      .insert({
        user_id: userId,
        source: 'email_forward',
        ocr_status: 'failed',
        ocr_error:
          "We couldn't extract a total from this email. Please review.",
        vendor: parsed?.vendor ?? null,
        notes: `Forwarded from: ${payload.Subject}`,
      })
      .select('id')
      .single();

    return jsonResponse({
      ok: true,
      receipt_id: receipt?.id,
      path: 'body_parse_failed',
      parser: parsed?.source,
    });
  }

  // Create the receipt fully populated. ocr_status='manual' marks it as
  // "no machine vision was run" — distinct from done/failed.
  const { data: receipt, error: createErr } = await admin
    .from('receipts')
    .insert({
      user_id: userId,
      source: 'email_forward',
      ocr_status: 'manual',
      ocr_provider: parsed.source,
      ocr_raw: parsed.rawExtract,
      vendor: parsed.vendor,
      vendor_normalized: normalizeVendor(parsed.vendor),
      total_cents: parsed.totalCents,
      tax_cents: parsed.taxCents,
      txn_date: parsed.txnDate,
      notes: `Forwarded from: ${payload.Subject}`,
    })
    .select('*')
    .single();

  if (createErr || !receipt) {
    return errorResponse('Failed to create receipt', 500, createErr?.message);
  }

  // Categorize via the existing function
  const { error: catErr } = await admin.functions.invoke(
    'categorize-receipt',
    { body: { receipt_id: receipt.id } },
  );
  if (catErr) console.warn('categorize-receipt invoke failed:', catErr);

  return jsonResponse({
    ok: true,
    receipt_id: receipt.id,
    path: 'body_parse',
    parser: parsed.source,
    extracted: {
      vendor: parsed.vendor,
      total_cents: parsed.totalCents,
    },
  });
}

// -------------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------------

function extractShortId(recipient: string): string | null {
  // u-abc1234@inbound.taxshoebox.com → abc1234
  const m = recipient.match(/^u-([a-z0-9]+)@/i);
  return m ? m[1].toLowerCase() : null;
}

function pickImageAttachment(
  attachments: NonNullable<PostmarkInbound['Attachments']>,
): NonNullable<PostmarkInbound['Attachments']>[number] | null {
  // Skip inline images by ContentType heuristic (most are tracking pixels)
  const candidates = attachments.filter((a) => {
    if (a.ContentLength < 5000) return false; // <5KB is too small to be a useful receipt
    return (
      a.ContentType === 'application/pdf' ||
      a.ContentType.startsWith('image/')
    );
  });

  // Largest file wins (most receipts have one big attachment + maybe a tiny logo)
  candidates.sort((a, b) => b.ContentLength - a.ContentLength);
  return candidates[0] ?? null;
}

function guessExtension(contentType: string, name: string): string {
  if (contentType === 'application/pdf') return 'pdf';
  if (contentType === 'image/jpeg') return 'jpg';
  if (contentType === 'image/png') return 'png';
  if (contentType === 'image/heic') return 'heic';
  if (contentType === 'image/webp') return 'webp';
  // Fall back to the name's extension
  const m = name.match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toLowerCase() : 'bin';
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function parseEmailDate(s: string): Date | null {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}
