import { categoryById } from './categories.ts';
import { compareReceipts, yearOf, type YearSummary } from './summary.ts';
import type { Receipt } from './types.ts';

export type Cell = string | number | null | { money: number };

/**
 * One CSV field. Text that a spreadsheet would run as a formula (leading
 * = + - @, tab or carriage return) gets a leading apostrophe, because vendor
 * names and notes come from OCR, email bodies and user typing. Money is
 * passed as { money: cents } so amounts are never mangled by that guard.
 */
export function csvCell(v: Cell): string {
  if (v === null) return '';
  if (typeof v === 'object') return (v.money / 100).toFixed(2);
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: readonly (readonly Cell[])[]): string {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** Every receipt in the year, one row each, for an accountant's spreadsheet. */
export function receiptsCsv(receipts: readonly Receipt[], year: number): string {
  const rows: Cell[][] = [
    ['Date', 'Vendor', 'Amount', 'Tax', 'Category', 'Schedule C line', 'Deductible', 'Business', 'Status', 'Notes'],
  ];
  for (const r of [...receipts].filter((x) => yearOf(x) === year).sort(compareReceipts).reverse()) {
    const cat = categoryById(r.categoryId);
    const deductible =
      r.isBusiness && r.totalCents !== null ? { money: Math.round(r.totalCents * (cat ? cat.deductiblePct : 1)) } : null;
    rows.push([
      r.date,
      r.vendor || null,
      r.totalCents === null ? null : { money: r.totalCents },
      r.taxCents === null ? null : { money: r.taxCents },
      cat?.name ?? (r.isBusiness ? 'Uncategorized' : null),
      cat?.line ?? null,
      deductible,
      r.isBusiness ? 'Yes' : 'No',
      r.status === 'reviewed' ? 'Reviewed' : 'Needs review',
      r.notes || null,
    ]);
  }
  return toCsv(rows);
}

/** The Schedule C line totals shown on the export screen. */
export function summaryCsv(s: YearSummary): string {
  const rows: Cell[][] = [['Schedule C line', 'Category', 'Receipts', 'Total', 'Deductible']];
  for (const l of s.lines) {
    rows.push([l.line === 'unc' ? null : l.line, l.name, l.count, { money: l.grossCents }, { money: l.deductibleCents }]);
  }
  rows.push([null, 'Total', s.businessCount, { money: s.grossCents }, { money: s.deductibleCents }]);
  return toCsv(rows);
}
