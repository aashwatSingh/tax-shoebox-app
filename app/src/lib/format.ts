// Formatting helpers, kept tiny and pure.

/**
 * Format an integer cent amount as a localized currency string.
 * formatMoney(1234) -> "$12.34"
 * formatMoney(null) -> "—"
 * formatMoney(0) -> "$0.00"
 */
export function formatMoney(
  cents: number | null | undefined,
  currency = 'USD',
): string {
  if (cents == null) return '—';
  const dollars = cents / 100;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(dollars);
  } catch {
    // Fallback if the runtime doesn't support a currency code
    return `$${dollars.toFixed(2)}`;
  }
}

/**
 * Format a YYYY-MM-DD ISO date as "Mon DD" or "Mon DD, YYYY" if not the
 * current year. Returns "—" for null.
 */
export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  const now = new Date();
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
  });
}

/**
 * Format a relative time like "2 minutes ago" or "yesterday".
 * Falls back to formatShortDate for anything older than 7 days.
 */
export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 60) return 'just now';
  if (seconds < 3600) {
    const m = Math.floor(seconds / 60);
    return `${m} minute${m === 1 ? '' : 's'} ago`;
  }
  if (seconds < 86400) {
    const h = Math.floor(seconds / 3600);
    return `${h} hour${h === 1 ? '' : 's'} ago`;
  }
  if (seconds < 604800) {
    const d = Math.floor(seconds / 86400);
    if (d === 1) return 'yesterday';
    return `${d} days ago`;
  }
  return formatShortDate(iso.slice(0, 10));
}

/**
 * Convert an ISO timestamp to local YYYY-MM-DD.
 */
export function toLocalISODate(d: Date = new Date()): string {
  const tzOffset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

/**
 * Parse a user-typed currency string ("$12.34", "12.34", "12") into cents.
 * Returns null for empty/invalid input.
 */
export function parseMoneyToCents(input: string): number | null {
  const cleaned = input.replace(/[^0-9.\-]/g, '');
  if (!cleaned) return null;
  const n = parseFloat(cleaned);
  if (Number.isNaN(n)) return null;
  return Math.round(n * 100);
}

/**
 * Vendor name normalization for cache lookups. MUST match the server-side
 * implementation in supabase/functions/_shared/types.ts.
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
