import type { ReceiptWithCategory } from '@/types/db';
import type { IncomeEntry } from './income';

// =========================================================================
// CSV export
// =========================================================================

/**
 * Build a flat CSV of every receipt + every income entry for a tax year,
 * suitable for handing off to a CPA or importing into TurboTax / FreshBooks.
 *
 * Two sections concatenated: Income, then Expenses. Both use the same
 * header columns where possible.
 */
export function buildReceiptsCSV(
  year: number,
  receipts: ReceiptWithCategory[],
  income: IncomeEntry[],
): string {
  const rows: string[][] = [];

  rows.push([
    'Section',
    'Date',
    'Vendor / Source',
    'Description',
    'Schedule C Line',
    'Category',
    'Amount',
    'Tax',
    'Business?',
    'Notes',
    'Currency',
  ]);

  // Income block
  for (const i of income) {
    rows.push([
      'Income',
      i.received_date,
      text(i.source_name),
      sourceTypeLabel(i.source_type),
      '1',
      'Gross receipts (Sch C line 1)',
      formatPlain(i.amount_cents),
      '',
      'Yes',
      text(i.notes),
      i.currency ?? 'USD',
    ]);
  }

  // Expenses block
  for (const r of receipts) {
    rows.push([
      'Expense',
      r.txn_date ?? '',
      text(r.vendor) || 'Untitled',
      '', // description / line items aren't summarised here
      r.category_line ?? '',
      text(r.category_name) || 'Uncategorized',
      formatPlain(r.total_cents ?? 0),
      formatPlain(r.tax_cents ?? 0),
      r.is_business ? 'Yes' : 'No',
      text(r.notes),
      r.currency ?? 'USD',
    ]);
  }

  return rows.map((row) => row.map(escapeCsv).join(',')).join('\n');
}

function escapeCsv(s: string): string {
  if (s == null) return '';
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Text someone else may have written: a vendor from a scan, a note from an
 * email. A spreadsheet would run it as a formula if it starts with one of
 * these characters, so it gets a leading apostrophe. Amounts don't go through
 * here, or a negative one would stop being a number. The web app does the same
 * (marketing/src/lib/ledger/csv.ts).
 */
function text(s: string | null): string {
  if (!s) return '';
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

function formatPlain(cents: number): string {
  return (cents / 100).toFixed(2);
}

function sourceTypeLabel(t: IncomeEntry['source_type']): string {
  switch (t) {
    case '1099_nec':
      return '1099-NEC';
    case '1099_k':
      return '1099-K';
    case 'invoice':
      return 'Invoice';
    case 'cash':
      return 'Cash';
    default:
      return 'Other';
  }
}
