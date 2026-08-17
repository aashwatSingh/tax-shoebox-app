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

export type CategoryGuess = {
  categoryId: string;
  confidence: number;
  source: 'cache_user' | 'cache_global' | 'claude' | 'fallback';
  reasoning?: string;
};

/**
 * Normalize a vendor name for cache lookups.
 *
 * Goal: "Starbucks Store #4827", "STARBUCKS #4827 NYC", and "starbucks coffee"
 * should all hit the same cache row.
 *
 * Strategy: lowercase, strip store/location numbers, drop common chain
 * suffixes (LLC, INC, store, the), collapse whitespace.
 */
export function normalizeVendor(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .toLowerCase()
    .replace(/[#\d]+/g, ' ')
    .replace(/\b(llc|inc|corp|co|store|the|a|an)\b/g, ' ')
    .replace(/[^\w\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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
