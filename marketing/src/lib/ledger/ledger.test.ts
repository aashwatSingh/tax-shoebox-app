import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, categoryById, compareLines } from './categories.ts';
import { csvCell, receiptsCsv, summaryCsv, toCsv } from './csv.ts';
import { sampleReceipts } from './seed.ts';
import { suggestCategory } from './suggest.ts';
import {
  availableYears,
  defaultYear,
  EMPTY_FILTER,
  filterReceipts,
  formatDate,
  groupByMonth,
  monthlyTotals,
  neighbours,
  nextToReview,
  parseMoneyInput,
  summarizeYear,
} from './summary.ts';
import type { Receipt } from './types.ts';

let n = 0;
function r(p: Partial<Receipt>): Receipt {
  n += 1;
  return {
    id: `r${n}`,
    vendor: 'Vendor',
    totalCents: 1000,
    taxCents: null,
    date: '2026-03-10',
    categoryId: 'office',
    suggestion: null,
    isBusiness: true,
    notes: '',
    status: 'reviewed',
    source: 'upload',
    image: null,
    items: [],
    payment: null,
    createdAt: `2026-03-10T12:00:${String(n % 60).padStart(2, '0')}.000Z`,
    updatedAt: '2026-03-10T12:00:00.000Z',
    ...p,
  };
}

test('categories match the migration seed: 20 system categories, meals at 50%', () => {
  assert.equal(CATEGORIES.length, 20);
  assert.equal(new Set(CATEGORIES.map((c) => c.id)).size, 20);
  assert.equal(categoryById('meals')?.line, '24b');
  assert.equal(categoryById('meals')?.deductiblePct, 0.5);
  assert.ok(CATEGORIES.filter((c) => c.id !== 'meals').every((c) => c.deductiblePct === 1));
  assert.equal(categoryById('nope'), null);
  assert.equal(categoryById(null), null);
});

test('Schedule C lines sort like the form', () => {
  const lines = ['24b', '9', '16b', '30', '8', '16a', '24a', 'unc', '27a'];
  assert.deepEqual([...lines].sort(compareLines), ['8', '9', '16a', '16b', '24a', '24b', '27a', '30', 'unc']);
});

test('summarizeYear halves meals, skips personal and other years, keeps uncategorized visible', () => {
  const s = summarizeYear(
    [
      r({ categoryId: 'meals', totalCents: 3001 }),
      r({ categoryId: 'office', totalCents: 2000 }),
      r({ categoryId: 'office', totalCents: 500 }),
      r({ categoryId: null, totalCents: 700 }),
      r({ isBusiness: false, totalCents: 99999 }),
      r({ date: '2025-12-31', totalCents: 88888 }),
      r({ totalCents: null }),
      r({ status: 'needs_review', date: null, totalCents: null }),
    ],
    2026,
  );
  assert.deepEqual(
    s.lines.map((l) => [l.line, l.grossCents, l.deductibleCents, l.count]),
    [
      ['18', 2500, 2500, 2],
      ['24b', 3001, 1501, 1],
      ['unc', 700, 700, 1],
    ],
  );
  assert.equal(s.grossCents, 6201);
  assert.equal(s.deductibleCents, 4701);
  assert.equal(s.businessCount, 4);
  assert.equal(s.personalCount, 1);
  assert.equal(s.uncategorizedCount, 1);
  assert.equal(s.needsReviewCount, 1, 'an undated upload still counts as waiting');
});

test('monthlyTotals buckets business receipts by calendar month', () => {
  const m = monthlyTotals(
    [r({ date: '2026-01-31', totalCents: 100 }), r({ date: '2026-12-01', totalCents: 250 }), r({ date: '2026-12-09', totalCents: 50 }), r({ isBusiness: false, date: '2026-12-09' })],
    2026,
  );
  assert.equal(m.length, 12);
  assert.equal(m[0], 100);
  assert.equal(m[11], 300);
  assert.equal(m.reduce((a, b) => a + b, 0), 400);
});

test('years: current year always offered; default falls back to the last year with data', () => {
  const rs = [r({ date: '2025-05-01' }), r({ date: '2024-02-02' })];
  assert.deepEqual(availableYears(rs, 2026), [2026, 2025, 2024]);
  assert.equal(defaultYear(rs, 2026), 2025);
  assert.equal(defaultYear([...rs, r({ date: '2026-01-02' })], 2026), 2026);
  assert.equal(defaultYear([], 2026), 2026);
});

test('filterReceipts searches vendor, notes, category and amount; undated uploads stay on top', () => {
  const a = r({ vendor: 'Blue Bottle Coffee', date: '2026-05-01', categoryId: 'meals', totalCents: 1840 });
  const b = r({ vendor: 'Staples', date: '2026-06-01', notes: 'Archival sleeves' });
  const c = r({ vendor: '', date: null, status: 'needs_review', categoryId: null });
  const all = [a, b, c];
  assert.deepEqual(filterReceipts(all, EMPTY_FILTER).map((x) => x.id), [c.id, b.id, a.id]);
  assert.deepEqual(filterReceipts(all, { ...EMPTY_FILTER, query: 'coffee' }).map((x) => x.id), [a.id]);
  assert.deepEqual(filterReceipts(all, { ...EMPTY_FILTER, query: 'archival' }).map((x) => x.id), [b.id]);
  assert.deepEqual(filterReceipts(all, { ...EMPTY_FILTER, query: 'meals' }).map((x) => x.id), [a.id]);
  assert.deepEqual(filterReceipts(all, { ...EMPTY_FILTER, query: '18.40' }).map((x) => x.id), [a.id]);
  assert.deepEqual(filterReceipts(all, { ...EMPTY_FILTER, categoryId: 'none' }).map((x) => x.id), [c.id]);
  assert.deepEqual(filterReceipts(all, { ...EMPTY_FILTER, status: 'needs_review' }).map((x) => x.id), [c.id]);
  assert.deepEqual(filterReceipts(all, { ...EMPTY_FILTER, year: 2025 }).map((x) => x.id), [c.id], 'undated work is never hidden by a year filter');
});

test('groupByMonth keeps order and totals business money only', () => {
  const list = filterReceipts(
    [r({ date: '2026-07-14', totalCents: 500 }), r({ date: '2026-07-02', totalCents: 250, isBusiness: false }), r({ date: '2026-06-30', totalCents: 100 }), r({ date: null, status: 'needs_review', totalCents: null })],
    EMPTY_FILTER,
  );
  const g = groupByMonth(list);
  assert.deepEqual(g.map((x) => [x.key, x.label, x.totalCents, x.receipts.length]), [
    ['undated', 'No date yet', 0, 1],
    ['2026-07', 'July 2026', 500, 2],
    ['2026-06', 'June 2026', 100, 1],
  ]);
});

test('review queue walks forward and wraps; neighbours step through the list', () => {
  const list = [r({ id: 'a', status: 'needs_review' }), r({ id: 'b' }), r({ id: 'c', status: 'needs_review' }), r({ id: 'd' })];
  assert.equal(nextToReview(list, 'a'), 'c');
  assert.equal(nextToReview(list, 'c'), 'a');
  assert.equal(nextToReview(list, 'b'), 'c');
  assert.equal(nextToReview([r({ id: 'x', status: 'needs_review' })], 'x'), null);
  assert.deepEqual(neighbours(list, 'b'), { prev: 'a', next: 'c' });
  assert.deepEqual(neighbours(list, 'a'), { prev: null, next: 'b' });
  assert.deepEqual(neighbours(list, 'zz'), { prev: null, next: null });
});

test('csvCell neutralizes formulas in text but leaves money alone', () => {
  assert.equal(csvCell('=HYPERLINK("http://x")'), `"'=HYPERLINK(""http://x"")"`);
  assert.equal(csvCell('+1 555'), "'+1 555");
  assert.equal(csvCell('-cmd'), "'-cmd");
  assert.equal(csvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(csvCell('Smith, Kade & Co'), '"Smith, Kade & Co"');
  assert.equal(csvCell('line\nbreak'), '"line\nbreak"');
  assert.equal(csvCell({ money: 1840 }), '18.40');
  assert.equal(csvCell({ money: 5 }), '0.05');
  assert.equal(csvCell(null), '');
  assert.equal(csvCell(3), '3');
  assert.equal(toCsv([['a', 'b'], [1, null]]), 'a,b\r\n1,\r\n');
});

test('receiptsCsv lists one year, oldest first, with deductible amounts', () => {
  const csv = receiptsCsv(
    [
      r({ vendor: 'Late', date: '2026-09-01', categoryId: 'meals', totalCents: 2001 }),
      r({ vendor: 'Early', date: '2026-02-01', totalCents: 1000 }),
      r({ vendor: 'Other year', date: '2025-02-01' }),
      r({ vendor: 'Home', date: '2026-03-01', isBusiness: false, categoryId: null }),
    ],
    2026,
  );
  const lines = csv.trim().split('\r\n');
  assert.equal(lines[0], 'Date,Vendor,Amount,Tax,Category,Schedule C line,Deductible,Business,Status,Notes');
  assert.equal(lines.length, 4);
  assert.match(lines[1], /^2026-02-01,Early,10\.00,,Office expense,18,10\.00,Yes,Reviewed,$/);
  assert.match(lines[2], /^2026-03-01,Home,10\.00,,,,,No,Reviewed,$/);
  assert.match(lines[3], /^2026-09-01,Late,20\.01,,Meals,24b,10\.01,Yes,Reviewed,$/);
});

test('summaryCsv ends with a total row', () => {
  const csv = summaryCsv(summarizeYear([r({ categoryId: 'meals', totalCents: 1000 }), r({ categoryId: null, totalCents: 300 })], 2026));
  assert.deepEqual(csv.trim().split('\r\n'), [
    'Schedule C line,Category,Receipts,Total,Deductible',
    '24b,Meals,1,10.00,5.00',
    ',Uncategorized,1,3.00,3.00',
    ',Total,2,13.00,8.00',
  ]);
});

test('suggestCategory matches whole words only', () => {
  assert.deepEqual(suggestCategory('Shell Oil 57442'), { categoryId: 'car-truck', confidence: 0.88 });
  assert.equal(suggestCategory('Shellfish Shack')?.categoryId, undefined);
  assert.equal(suggestCategory("Torchy's Tacos")?.categoryId, 'meals');
  assert.equal(suggestCategory('AT&T Wireless')?.categoryId, 'utilities');
  assert.equal(suggestCategory('B&H Photo')?.categoryId, 'supplies');
  assert.equal(suggestCategory(''), null);
  assert.equal(suggestCategory('Unknown Merchant LLC'), null);
});

test('money input parsing', () => {
  assert.equal(parseMoneyInput('$1,234.5'), 123450);
  assert.equal(parseMoneyInput('18.40'), 1840);
  assert.equal(parseMoneyInput(' 7 '), 700);
  assert.equal(parseMoneyInput(''), null);
  assert.equal(parseMoneyInput('12.345'), 'invalid');
  assert.equal(parseMoneyInput('-5'), 'invalid');
  assert.equal(parseMoneyInput('abc'), 'invalid');
});

test('formatDate never shifts a calendar date', () => {
  assert.equal(formatDate('2026-01-01'), 'Jan 1, 2026');
  assert.equal(formatDate('2026-12-31', { year: false }), 'Dec 31');
  assert.equal(formatDate(null), 'No date');
});

test('sample data: consistent totals, valid categories, a few receipts waiting for review', () => {
  const rs = sampleReceipts(new Date(2026, 11, 17));
  assert.ok(rs.length >= 40);
  assert.equal(new Set(rs.map((x) => x.id)).size, rs.length);
  for (const x of rs) {
    assert.ok(x.categoryId === null || categoryById(x.categoryId), `${x.vendor} has a real category`);
    assert.ok(!x.suggestion || categoryById(x.suggestion.categoryId));
    assert.match(x.date ?? '', /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(x.date! <= '2026-12-17', 'no future dates');
    if (x.items.length) {
      const items = x.items.reduce((s, i) => s + i.cents, 0);
      assert.equal(items + (x.taxCents ?? 0), x.totalCents, `${x.vendor} items + tax = total`);
    }
  }
  const waiting = rs.filter((x) => x.status === 'needs_review');
  assert.ok(waiting.length >= 3 && waiting.length <= 6);
  assert.ok(waiting.every((x) => x.categoryId === null), 'unreviewed receipts only carry suggestions');
  assert.ok(rs.some((x) => !x.isBusiness), 'one personal receipt shows the exclusion');
});
