const FULL = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const WHOLE = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const COMPACT = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** $1,234.56 */
export const formatCents = (cents: number) => FULL.format(cents / 100);
/** $1,235 */
export const formatWhole = (cents: number) => WHOLE.format(cents / 100);
/** $1.2K, for chart axes. */
export const formatCompact = (cents: number) => COMPACT.format(cents / 100);

/** A clean axis maximum at or above `cents`: 1, 2 or 5 times a power of ten. */
export function niceCeiling(cents: number): number {
  if (cents <= 0) return 10000;
  const exp = 10 ** Math.floor(Math.log10(cents));
  for (const m of [1, 2, 5, 10]) if (m * exp >= cents) return m * exp;
  return 10 * exp;
}
