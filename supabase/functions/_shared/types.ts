// Shared types between Edge Functions, kept small on purpose.

export type ParsedReceipt = {
  vendor: string | null;
  totalCents: number | null;
  taxCents: number | null;
  currency: string | null;
  txnDate: string | null; // ISO yyyy-mm-dd
  lineItems: Array<{
    description: string;
    quantity: number | null;
    unitPriceCents: number | null;
    totalCents: number;
  }>;
  raw: unknown;
  provider: 'mindee' | 'documentai' | 'manual';
  confidence: number | null;
};

// Stored on receipts.ocr_error (visible to the owner) and returned to callers.
export const OCR_FAILED_MESSAGE =
  "We couldn't read this receipt. Try again, or enter the details manually.";

export type CategoryGuess = {
  categoryId: string;
  confidence: number;
  source: 'cache_user' | 'cache_global' | 'claude' | 'fallback';
  reasoning?: string;
};

/**
 * Normalize a vendor name into its vendor_cache key.
 *
 * "Staples #221", "STAPLES 00102186" and "The Staples Store" are one vendor,
 * and so are "AMAZON.COM*P71Q43B63" and "AMAZON.COM*FH5164X13": the end is an
 * order code. "SQ *JOE'S CAFE" and "PAYPAL *ANNA" name a payment processor
 * first, so what follows it is always kept.
 *
 * The app and the server each have a copy of this function, because each is
 * built on its own. They MUST match, or a user's corrections are saved under
 * keys the server never looks up (_tests/normalizeVendor.test.ts checks).
 */
export function normalizeVendor(raw: string | null | undefined): string {
  if (!raw) return '';
  return keyWords(raw)
    .join(' ')
    .replace(/\d+/g, ' ')
    .replace(/\b(llc|inc|corp|co|store|the|a|an)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function plainLetters(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, ''); // accents
}

function keyWords(raw: string): string[] {
  const words = plainLetters(raw)
    .replace(/\bwww\.|\.(com|org|net|gov|edu|io)\b/g, ' ')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

  const named = words.filter((word, i) => i === 0 || !isOrderCode(word));
  return PROCESSOR.test(named.join(' ')) ? words : named;
}

/**
 * What Claude is shown for a vendor whose answer will be shared. It holds only
 * the words the cache key is made from, plus their digits. Showing the full
 * text would let someone add words the key drops ("Starbucks 1nsurance"), and
 * have Claude's answer to those saved for every Starbucks customer.
 */
export function sharedVendorText(raw: string): string {
  return keyWords(raw).join(' ');
}

/** Letters the key can't hold, such as "保险" or "Кафе". */
export function hasLettersOutsideKey(raw: string): boolean {
  return /\p{L}/u.test(plainLetters(raw).replace(/[a-z]/g, ''));
}

/** Nothing but a processor's name or its short prefix ("sq", "tst", "in"). */
const PROCESSOR = /^([a-z]{1,3}|paypal|venmo|cash app)$/;

/** Letters and digits mixed, unless it is a word with a store number: "market12". */
function isOrderCode(word: string): boolean {
  return word.length >= 5 && /[a-z]/.test(word) && /\d/.test(word) && !/^[a-z]{4,}\d+$/.test(word);
}

/**
 * Money parsing helper. "12.34" -> 1234 cents. Robust to leading $, commas,
 * negative signs, trailing whitespace.
 */
export function parseMoneyToCents(
  input: string | number | null | undefined,
): number | null {
  if (input == null) return null;
  if (typeof input === 'number') return Math.round(input * 100);
  const cleaned = String(input).replace(/[^0-9.\-]/g, '');
  if (!cleaned) return null;
  const n = parseFloat(cleaned);
  if (Number.isNaN(n)) return null;
  return Math.round(n * 100);
}
