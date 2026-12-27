// =========================================================================
// inbound-email — request handler
// =========================================================================
// Turns one forwarded email into one receipt, trying in this order:
//   1. An attached PDF or photo goes to storage and then to process-receipt,
//      exactly like a camera capture.
//   2. Otherwise the body is read by _shared/emailParsers.ts. No paid call.
//   3. If the body has no total, a picture pasted inline is tried.
//   4. If all of that fails the receipt is still created, marked failed, so
//      the user sees the email arrived and can fill it in.
//
// Postmark retries any response that isn't 200, so receipts are keyed by
// MessageID (migration 0011): a retry finishes the receipt it started
// instead of creating a second one.
//
// Kept free of Deno globals and remote imports so it can be unit-tested;
// index.ts wires it to Deno.serve with a real Supabase client.
// =========================================================================

import { bearerToken, timingSafeEqual } from '../_shared/auth.ts';
import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts';
import { type EmailParseResult, parseEmail } from '../_shared/emailParsers.ts';
import { normalizeVendor, OCR_FAILED_MESSAGE } from '../_shared/types.ts';

export type InboundEmailDeps = {
  // deno-lint-ignore no-explicit-any
  admin: any;
  webhookAuth: string;
};

type Attachment = {
  Name: string;
  Content: string; // base64
  ContentType: string;
  ContentLength: number;
  /** Set when the HTML body shows this file inline. */
  ContentID?: string;
};

/** The parts of Postmark's inbound payload we read. */
type PostmarkInbound = {
  From?: string;
  FromFull?: { Email: string; Name?: string };
  To?: string;
  ToFull?: Array<{ Email: string }>;
  Subject?: string;
  TextBody?: string;
  HtmlBody?: string;
  Date?: string;
  MessageID?: string;
  Attachments?: Attachment[];
};

type Receipt = { id: string; image_path: string | null; ocr_status: string };
type Saved = { receipt: Receipt; isRetry: boolean };

export function createInboundEmailHandler({ admin, webhookAuth }: InboundEmailDeps) {
  return async function handle(req: Request): Promise<Response> {
    const cors = handleCors(req);
    if (cors) return cors;
    if (req.method !== 'POST') return errorResponse('Method not allowed', 405);

    const token = bearerToken(req);
    if (!token || !webhookAuth || !(await timingSafeEqual(token, webhookAuth))) {
      return errorResponse('Unauthorized', 401);
    }

    let mail: PostmarkInbound;
    try {
      mail = await req.json();
    } catch {
      return errorResponse('Invalid JSON', 400);
    }

    const userId = await findUser(mail);
    // 200, or Postmark would keep retrying mail that has nowhere to go.
    if (!userId) return jsonResponse({ ok: true, ignored: 'unknown_address' });

    const { attached, inline } = pickImages(mail);
    if (attached) return await receiptFromImage(userId, mail, attached);

    const parsed = parseEmail({
      from: mail.FromFull ? `${mail.FromFull.Name ?? ''} <${mail.FromFull.Email}>` : mail.From ?? '',
      subject: mail.Subject ?? '',
      textBody: mail.TextBody ?? '',
      htmlBody: mail.HtmlBody ?? '',
      date: mail.Date ?? '',
    });
    if (!parsed.totalCents && inline) return await receiptFromImage(userId, mail, inline);
    return await receiptFromBody(userId, mail, parsed);
  };

  async function findUser(mail: PostmarkInbound): Promise<string | null> {
    const recipients = mail.ToFull?.map((to) => to.Email) ?? [mail.To ?? ''];
    const shortId = recipients.map((to) => to.match(/^u-([a-z0-9]+)@/i)?.[1]).find(Boolean);
    if (!shortId) return null;

    const { data, error } = await admin
      .from('email_addresses')
      .select('user_id')
      .eq('short_id', shortId.toLowerCase())
      .eq('is_active', true)
      .maybeSingle();
    if (error) throw new Error(`address lookup failed: ${error.message}`);
    return data?.user_id ?? null;
  }

  /** Creates the receipt, or returns the one an earlier delivery created. */
  async function saveReceipt(
    userId: string,
    mail: PostmarkInbound,
    fields: Record<string, unknown>,
  ): Promise<Saved> {
    const messageId = mail.MessageID || null;
    const { data, error } = await admin
      .from('receipts')
      .insert({
        user_id: userId,
        source: 'email_forward',
        inbound_message_id: messageId,
        notes: `Forwarded email: ${mail.Subject ?? ''}`.trim(),
        ...fields,
      })
      .select('id, image_path, ocr_status')
      .maybeSingle();
    if (data) return { receipt: data, isRetry: false };
    if (error?.code !== '23505') throw new Error(`receipt insert failed: ${error?.message}`);

    const { data: existing, error: loadErr } = await admin
      .from('receipts')
      .select('id, image_path, ocr_status')
      .eq('user_id', userId)
      .eq('inbound_message_id', messageId)
      .maybeSingle();
    if (!existing) throw new Error(`receipt reload failed: ${loadErr?.message}`);
    return { receipt: existing, isRetry: true };
  }

  async function receiptFromImage(userId: string, mail: PostmarkInbound, image: Attachment) {
    const { receipt } = await saveReceipt(userId, mail, { ocr_status: 'pending' });

    if (!receipt.image_path) {
      const type = imageType(image)!;
      const path = `${userId}/${receipt.id}.${IMAGE_TYPES[type]}`;
      const { error: uploadErr } = await admin.storage
        .from('receipts')
        .upload(path, base64ToBytes(image.Content), { contentType: type, upsert: true });
      if (uploadErr) throw new Error(`upload failed: ${uploadErr.message}`);

      const { error: updateErr } = await admin
        .from('receipts')
        .update({ image_path: path })
        .eq('id', receipt.id);
      if (updateErr) throw new Error(`image path update failed: ${updateErr.message}`);
    }

    if (receipt.ocr_status === 'pending' && !(await invoke('process-receipt', receipt.id))) {
      // Still pending means OCR never started. The app offers a retry on a
      // failed receipt; a pending one would look busy forever.
      const { error } = await admin
        .from('receipts')
        .update({ ocr_status: 'failed', ocr_error: OCR_FAILED_MESSAGE })
        .eq('id', receipt.id)
        .eq('ocr_status', 'pending');
      if (error) console.error('[inbound-email] could not mark receipt failed', { receiptId: receipt.id, error });
    }
    return jsonResponse({ ok: true, receipt_id: receipt.id, path: 'image' });
  }

  async function receiptFromBody(userId: string, mail: PostmarkInbound, parsed: EmailParseResult) {
    const readable = Boolean(parsed.totalCents);
    const { receipt, isRetry } = await saveReceipt(userId, mail, {
      // 'manual' = read without OCR, as opposed to 'done' or 'failed'
      ocr_status: readable ? 'manual' : 'failed',
      ocr_error: readable ? null : "We couldn't find a total in this email. Please fill it in.",
      ocr_provider: `email:${parsed.source}`,
      vendor: parsed.vendor,
      vendor_normalized: parsed.vendor && normalizeVendor(parsed.vendor),
      total_cents: parsed.totalCents,
      tax_cents: parsed.taxCents,
      currency: parsed.currency ?? 'USD',
      txn_date: parsed.txnDate,
    });

    if (readable && parsed.vendor && !isRetry) await invoke('categorize-receipt', receipt.id);
    return jsonResponse({ ok: true, receipt_id: receipt.id, path: readable ? 'body' : 'unreadable' });
  }

  /** The receipt is already saved, so a failure here is logged, not returned. */
  async function invoke(name: string, receiptId: string): Promise<boolean> {
    try {
      const { error } = await admin.functions.invoke(name, { body: { receipt_id: receiptId } });
      if (error) console.error(`[inbound-email] ${name} failed`, { receiptId, error });
      return !error;
    } catch (error) {
      console.error(`[inbound-email] ${name} threw`, { receiptId, error });
      return false;
    }
  }
}

// -------------------------------------------------------------------------
// Attachments
// -------------------------------------------------------------------------

/** What the receipts bucket accepts (migration 0002), with file extensions. */
const IMAGE_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/webp': 'webp',
};
const MIN_IMAGE_BYTES = 5_000; // smaller is a logo or a tracking pixel
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // the bucket's limit

/** Mail apps often send a PDF as application/octet-stream, so check the name too. */
function imageType(file: Attachment): string | null {
  const declared = file.ContentType.split(';')[0].trim().toLowerCase();
  if (declared in IMAGE_TYPES) return declared;
  const ext = file.Name.split('.').pop()?.toLowerCase().replace('jpeg', 'jpg');
  return Object.keys(IMAGE_TYPES).find((type) => IMAGE_TYPES[type] === ext) ?? null;
}

/**
 * The likeliest receipt among the attachments. Pictures shown inside the
 * email are usually logos, so they are returned separately as a last resort.
 */
function pickImages(mail: PostmarkInbound): { attached?: Attachment; inline?: Attachment } {
  const usable = (mail.Attachments ?? [])
    .filter((f) => imageType(f) && f.ContentLength >= MIN_IMAGE_BYTES && f.ContentLength <= MAX_IMAGE_BYTES)
    .sort((a, b) => b.ContentLength - a.ContentLength);
  const isInline = (f: Attachment) =>
    Boolean(f.ContentID) && (mail.HtmlBody ?? '').includes(`cid:${f.ContentID!.replace(/[<>]/g, '')}`);

  const pdf = usable.find((f) => imageType(f) === 'application/pdf');
  return { attached: pdf ?? usable.find((f) => !isInline(f)), inline: usable.find(isInline) };
}

function base64ToBytes(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}
