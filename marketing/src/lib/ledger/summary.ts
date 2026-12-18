import { categoryById, compareLines } from './categories.ts';
import type { Receipt, ReceiptStatus } from './types.ts';

// Pure functions over a list of receipts. No dates are parsed with time
// zones: a receipt date is a calendar date string, compared as text.

export function yearOf(r: Pick<Receipt, 'date'>): number | null {
  if (!r.date || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return null;
  return Number(r.date.slice(0, 4));
}

/** Years that have receipts, newest first, always including `currentYear`. */
export function availableYears(receipts: readonly Receipt[], currentYear: number): number[] {
  const years = new Set<number>([currentYear]);
  for (const r of receipts) {
    const y = yearOf(r);
    if (y !== null) years.add(y);
  }
  return [...years].sort((a, b) => b - a);
}

/**
 * The year a screen should open on: the current year, unless it is empty and
 * an earlier year isn't (early January, mostly).
 */
export function defaultYear(receipts: readonly Receipt[], currentYear: number): number {
  if (receipts.some((r) => yearOf(r) === currentYear)) return currentYear;
  const years = availableYears(receipts, currentYear).filter((y) => y < currentYear);
  return years[0] ?? currentYear;
}

export type LineTotal = {
  line: string;
  /** Category name, or "Uncategorized" for line "unc". */
  name: string;
  categoryId: string | null;
  grossCents: number;
  deductibleCents: number;
  count: number;
};

export type YearSummary = {
  year: number;
  lines: LineTotal[];
  grossCents: number;
  deductibleCents: number;
  /** Business receipts with an amount, in the year. */
  businessCount: number;
  /** Receipts marked personal in the year; never totaled. */
  personalCount: number;
  uncategorizedCount: number;
  /** All receipts in the year, plus undated ones, still waiting for a person. */
  needsReviewCount: number;
};

/**
 * Schedule C totals for one year. Personal receipts are left out entirely;
 * receipts without a category land on an "Uncategorized" line so their money
 * is visible instead of silently dropped.
 */
export function summarizeYear(receipts: readonly Receipt[], year: number): YearSummary {
  const byLine = new Map<string, LineTotal>();
  let businessCount = 0;
  let personalCount = 0;
  let uncategorizedCount = 0;
  let needsReviewCount = 0;

  for (const r of receipts) {
    const y = yearOf(r);
    if (r.status === 'needs_review' && (y === year || y === null)) needsReviewCount += 1;
    if (y !== year) continue;
    if (!r.isBusiness) {
      personalCount += 1;
      continue;
    }
    if (r.totalCents === null || r.totalCents <= 0) continue;
    businessCount += 1;

    const cat = categoryById(r.categoryId);
    if (!cat) uncategorizedCount += 1;
    const key = cat ? cat.line : 'unc';
    const deductible = Math.round(r.totalCents * (cat ? cat.deductiblePct : 1));
    const row = byLine.get(key);
    if (row) {
      row.grossCents += r.totalCents;
      row.deductibleCents += deductible;
      row.count += 1;
    } else {
      byLine.set(key, {
        line: key,
        name: cat ? cat.name : 'Uncategorized',
        categoryId: cat ? cat.id : null,
        grossCents: r.totalCents,
        deductibleCents: deductible,
        count: 1,
      });
    }
  }

  const lines = [...byLine.values()].sort((a, b) => compareLines(a.line, b.line));
  return {
    year,
    lines,
    grossCents: lines.reduce((s, l) => s + l.grossCents, 0),
    deductibleCents: lines.reduce((s, l) => s + l.deductibleCents, 0),
    businessCount,
    personalCount,
    uncategorizedCount,
    needsReviewCount,
  };
}

/** Business spending per month, January first. */
export function monthlyTotals(receipts: readonly Receipt[], year: number): number[] {
  const months = new Array<number>(12).fill(0);
  for (const r of receipts) {
    if (!r.isBusiness || r.totalCents === null || yearOf(r) !== year) continue;
    months[Number(r.date!.slice(5, 7)) - 1] += r.totalCents;
  }
  return months;
}

export type ReceiptFilter = {
  query: string;
  /** A category id, 'all', or 'none' for uncategorized. */
  categoryId: string;
  status: 'all' | ReceiptStatus;
  year: number | 'all';
};

export const EMPTY_FILTER: ReceiptFilter = { query: '', categoryId: 'all', status: 'all', year: 'all' };

/** Newest first; undated receipts (fresh uploads) sit at the very top. */
export function compareReceipts(a: Receipt, b: Receipt): number {
  if (a.date !== b.date) {
    if (a.date === null) return -1;
    if (b.date === null) return 1;
    return a.date < b.date ? 1 : -1;
  }
  return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;
}

export function filterReceipts(receipts: readonly Receipt[], f: ReceiptFilter): Receipt[] {
  const q = f.query.trim().toLowerCase();
  return receipts
    .filter((r) => {
      if (f.status !== 'all' && r.status !== f.status) return false;
      if (f.categoryId === 'none' ? r.categoryId !== null : f.categoryId !== 'all' && r.categoryId !== f.categoryId)
        return false;
      if (f.year !== 'all' && yearOf(r) !== f.year && !(r.date === null && r.status === 'needs_review')) return false;
      if (!q) return true;
      const cat = categoryById(r.categoryId);
      const amount = r.totalCents === null ? '' : (r.totalCents / 100).toFixed(2);
      return [r.vendor, r.notes, cat?.name ?? '', amount, r.image?.name ?? ''].some((s) => s.toLowerCase().includes(q));
    })
    .sort(compareReceipts);
}

export type MonthGroup = {
  /** "2026-07", or "undated". */
  key: string;
  label: string;
  totalCents: number;
  receipts: Receipt[];
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Groups an already-sorted list by month, keeping its order. */
export function groupByMonth(sorted: readonly Receipt[]): MonthGroup[] {
  const groups: MonthGroup[] = [];
  for (const r of sorted) {
    const key = r.date ? r.date.slice(0, 7) : 'undated';
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) {
      const label = key === 'undated' ? 'No date yet' : `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
      g = { key, label, totalCents: 0, receipts: [] };
      groups.push(g);
    }
    g.receipts.push(r);
    if (r.isBusiness && r.totalCents !== null) g.totalCents += r.totalCents;
  }
  return groups;
}

/**
 * The receipt to open after `currentId` when working through the review
 * queue: the next one needing review in list order, wrapping around.
 */
export function nextToReview(sorted: readonly Receipt[], currentId: string): string | null {
  const queue = sorted.filter((r) => r.status === 'needs_review' && r.id !== currentId);
  if (queue.length === 0) return null;
  const at = sorted.findIndex((r) => r.id === currentId);
  const after = queue.find((r) => sorted.indexOf(r) > at);
  return (after ?? queue[0]).id;
}

/** Neighbours of `currentId` in list order, for J/K stepping. */
export function neighbours(sorted: readonly Receipt[], currentId: string): { prev: string | null; next: string | null } {
  const at = sorted.findIndex((r) => r.id === currentId);
  if (at < 0) return { prev: null, next: null };
  return { prev: sorted[at - 1]?.id ?? null, next: sorted[at + 1]?.id ?? null };
}

/** "Jul 14, 2026" from "2026-07-14", without touching time zones. */
export function formatDate(date: string | null, opts: { year?: boolean } = {}): string {
  if (!date) return 'No date';
  const m = MONTHS[Number(date.slice(5, 7)) - 1]?.slice(0, 3) ?? '';
  const d = Number(date.slice(8, 10));
  return opts.year === false ? `${m} ${d}` : `${m} ${d}, ${date.slice(0, 4)}`;
}

/** Today's calendar date in the user's own time zone, as YYYY-MM-DD. */
export function localDateString(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function parseMoneyInput(raw: string): number | null | 'invalid' {
  const s = raw.replace(/[$,\s]/g, '');
  if (s === '') return null;
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return 'invalid';
  const cents = Math.round(Number(s) * 100);
  return cents > 100_000_000_00 ? 'invalid' : cents;
}

export function centsToInput(cents: number | null): string {
  return cents === null ? '' : (cents / 100).toFixed(2);
}
