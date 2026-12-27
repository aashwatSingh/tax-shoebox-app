// =========================================================================
// Schedule C math — the rules that turn a pile of receipts into a tax form.
// =========================================================================
// All amounts are in cents (integer) to avoid floating-point pain.
// All inputs come from Postgres via the receipts/income tables.
//
// IRS rules encoded here are conservative and well-documented. We do NOT
// try to predict what the user owes — we just classify expenses correctly
// and show line-level subtotals matching IRS Schedule C (Form 1040).
// =========================================================================

import type { ReceiptWithCategory } from '@/types/db';

/**
 * IRS business mileage rates in cents per mile, newest first, each from the
 * day it took effect. The rate can change mid-year, as it did in July 2026.
 * A trip after the last row uses that row until the next one is added.
 *
 * Source: https://www.irs.gov/tax-professionals/standard-mileage-rates
 */
const MILEAGE_RATES = [
  { from: '2026-07-01', centsPerMile: 76 },
  { from: '2026-01-01', centsPerMile: 72.5 },
  { from: '2025-01-01', centsPerMile: 70 },
  { from: '2024-01-01', centsPerMile: 67 },
  { from: '2023-01-01', centsPerMile: 65.5 },
];

const METERS_PER_MILE = 1609.344;

/**
 * Lines that have special deductibility rules. Most lines are 100% deductible;
 * meals (24b) are limited to 50% by §274(n).
 */
const DEDUCTIBLE_PERCENT_BY_LINE: Record<string, number> = {
  '24b': 0.5, // Meals
};

export const SCHEDULE_C_LINE_NAMES: Record<string, string> = {
  '8': 'Advertising',
  '9': 'Car and truck expenses',
  '10': 'Commissions and fees',
  '11': 'Contract labor',
  '12': 'Depletion',
  '13': 'Depreciation',
  '14': 'Employee benefit programs',
  '15': 'Insurance (other than health)',
  '16a': 'Mortgage interest',
  '16b': 'Other interest',
  '17': 'Legal and professional services',
  '18': 'Office expense',
  '19': 'Pension and profit-sharing plans',
  '20a': 'Vehicles, machinery, and equipment rent',
  '20b': 'Other business property rent',
  '21': 'Repairs and maintenance',
  '22': 'Supplies',
  '23': 'Taxes and licenses',
  '24a': 'Travel',
  '24b': 'Deductible meals',
  '25': 'Utilities',
  '26': 'Wages',
  '27a': 'Other expenses',
  '30': 'Business use of home',
  'unc': 'Uncategorized',
};

export type LineSubtotal = {
  scheduleCLine: string;
  lineDescription: string;
  grossCents: number;
  deductibleCents: number;
  receiptCount: number;
};

export type ScheduleCSummary = {
  year: number;
  /** Gross income from income_entries (1099, invoices, cash) */
  grossIncomeCents: number;
  /** Sum of business receipts (regardless of category), purely for display */
  totalExpensesCents: number;
  /** Sum of deductibleCents across all lines (after meals 50% etc.) */
  totalDeductionsCents: number;
  /** Mileage-derived deduction (auto-calculated, line 9) */
  vehicleDeductionCents: number;
  /** grossIncome - totalDeductions - vehicleDeduction */
  netProfitCents: number;
  /** Per-Schedule-C-line breakdown (only lines with activity) */
  lines: LineSubtotal[];
  /** Business receipts left out of every total until someone enters their dollar amount. */
  foreignCurrencyCount: number;
};

export type BusinessTrip = {
  /** The local calendar date, YYYY-MM-DD */
  date: string;
  meters: number;
};

export type DashboardInput = {
  year: number;
  receipts: ReceiptWithCategory[];
  /** Sum of income_entries cents for the year */
  grossIncomeCents: number;
  businessTrips: BusinessTrip[];
};

/**
 * Totals are in US dollars. A receipt in another currency can't be added to
 * them: 5,000 yen is not $5,000. The app doesn't look up exchange rates, so it
 * asks for the dollar amount instead.
 */
export function isInDollars(receipt: { currency: string | null }): boolean {
  return (receipt.currency ?? 'USD').toUpperCase() === 'USD';
}

/**
 * Compute the full Schedule C summary for a tax year.
 *
 * Receipts are grouped by Schedule C line, deductibility rules are applied,
 * mileage is converted to a vehicle-expense line via the standard rate, and
 * the net is computed.
 *
 * Receipts where is_business=false are excluded entirely — they don't appear
 * on Schedule C. Receipts in another currency are excluded and counted.
 */
export function computeScheduleC(input: DashboardInput): ScheduleCSummary {
  const businessReceipts = input.receipts.filter((r) => r.is_business);

  const byLine = new Map<string, LineSubtotal>();
  let totalExpensesCents = 0;
  let foreignCurrencyCount = 0;

  for (const r of businessReceipts) {
    const cents = r.total_cents ?? 0;
    if (cents === 0) continue;
    if (!isInDollars(r)) {
      foreignCurrencyCount += 1;
      continue;
    }
    totalExpensesCents += cents;

    const line = r.category_line ?? 'unc';

    const pct = DEDUCTIBLE_PERCENT_BY_LINE[line] ?? 1.0;
    const deductible = Math.round(cents * pct);

    const existing = byLine.get(line);
    if (existing) {
      existing.grossCents += cents;
      existing.deductibleCents += deductible;
      existing.receiptCount += 1;
    } else {
      byLine.set(line, {
        scheduleCLine: line,
        lineDescription: SCHEDULE_C_LINE_NAMES[line] ?? 'Other / Unknown',
        grossCents: cents,
        deductibleCents: deductible,
        receiptCount: 1,
      });
    }
  }

  // Vehicle expenses — calculated from miles, not receipts. This goes on
  // line 9 ("Car and truck expenses"). If the user has receipts already
  // categorized to line 9 (gas/repairs under actual-expenses method), we
  // ADD them — but in v1 we encourage standard mileage and keep the two
  // visibly separate so we can warn if the user is mixing methods.
  const vehicleDeductionCents = mileageDeductionCents(input.businessTrips);

  // Sort lines by Schedule C line number (numeric portion)
  const lines = Array.from(byLine.values()).sort((a, b) => {
    const an = parseInt(a.scheduleCLine, 10);
    const bn = parseInt(b.scheduleCLine, 10);
    if (Number.isNaN(an) && Number.isNaN(bn)) {
      return a.scheduleCLine.localeCompare(b.scheduleCLine);
    }
    if (Number.isNaN(an)) return 1;
    if (Number.isNaN(bn)) return -1;
    return an - bn;
  });

  const totalDeductionsCents = lines.reduce(
    (sum, l) => sum + l.deductibleCents,
    0,
  );

  const netProfitCents =
    input.grossIncomeCents - totalDeductionsCents - vehicleDeductionCents;

  return {
    year: input.year,
    grossIncomeCents: input.grossIncomeCents,
    totalExpensesCents,
    totalDeductionsCents,
    vehicleDeductionCents,
    netProfitCents,
    lines,
    foreignCurrencyCount,
  };
}

/**
 * Build a per-month aggregation for the trend chart on the dashboard.
 * Returns a 12-element array indexed Jan=0 ... Dec=11.
 */
export function monthlyTotals(
  receipts: ReceiptWithCategory[],
  year: number,
): number[] {
  const months = new Array(12).fill(0);
  for (const r of receipts) {
    if (!r.is_business || r.total_cents == null || !isInDollars(r)) continue;
    const date = r.txn_date ? new Date(`${r.txn_date}T00:00:00`) : null;
    if (!date || Number.isNaN(date.getTime())) continue;
    if (date.getFullYear() !== year) continue;
    months[date.getMonth()] += r.total_cents;
  }
  return months;
}

/** Each trip at the rate in force that day, rounded once at the end. */
export function mileageDeductionCents(trips: BusinessTrip[]): number {
  const cents = trips.reduce(
    (sum, trip) => sum + (trip.meters / METERS_PER_MILE) * mileageRateOn(trip.date),
    0,
  );
  return Math.round(cents);
}

export function mileageRateOn(date: string): number {
  const rate = MILEAGE_RATES.find((r) => date >= r.from) ?? MILEAGE_RATES[MILEAGE_RATES.length - 1];
  return rate.centsPerMile;
}

/** Shown next to any total that leaves receipts out. Null when none are. */
export function foreignCurrencyNote(count: number): string | null {
  if (count === 0) return null;
  return count === 1
    ? '1 receipt in another currency is not included. Open it and enter the amount in US dollars.'
    : `${count} receipts in other currencies are not included. Open each one and enter the amount in US dollars.`;
}

/**
 * Friendly description of the deductibility rule for a given line, for
 * showing to users who tap a "why isn't this 100%?" tooltip.
 */
export function deductibilityNote(scheduleCLine: string): string | null {
  if (scheduleCLine === '24b') {
    return 'Business meals are 50% deductible per IRC §274(n).';
  }
  return null;
}
