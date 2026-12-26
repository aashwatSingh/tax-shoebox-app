import { categoryById } from '../src/lib/ledger/categories.ts';
import type { Category } from '../src/lib/ledger/types.ts';

// Illustrative receipts for the landing page. The categories, line numbers and
// deductible shares are the app's own; the merchants and amounts are made up,
// and the page says so wherever they appear.
const RECEIPTS = [
  { date: '2026-03-03', merchant: 'Adobe Creative Cloud', categoryId: 'office', cents: 5999, review: false },
  { date: '2026-03-05', merchant: 'Uber', categoryId: 'car-truck', cents: 2340, review: false },
  { date: '2026-03-08', merchant: 'Delta Air Lines', categoryId: 'travel', cents: 41260, review: false },
  { date: '2026-03-12', merchant: 'Blue Bottle Coffee', categoryId: 'meals', cents: 1875, review: true },
  { date: '2026-03-14', merchant: 'Staples', categoryId: 'supplies', cents: 8612, review: false },
];

export type SampleReceipt = Omit<(typeof RECEIPTS)[number], 'categoryId'> & { category: Category };

export const SAMPLE_RECEIPTS: SampleReceipt[] = RECEIPTS.map(({ categoryId, ...r }) => ({
  ...r,
  category: categoryById(categoryId)!,
}));
