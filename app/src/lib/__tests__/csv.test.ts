import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildReceiptsCSV } from '../csv.ts';

const receipt = (over: object) =>
  ({ vendor: 'Staples', total_cents: 1_000, tax_cents: 80, currency: 'USD', is_business: true, txn_date: '2026-03-01', notes: null, category_name: 'Office Expense', category_line: '18', ...over }) as never;
const lines = (...receipts: never[]) => buildReceiptsCSV(2026, receipts, []).split('\n').slice(1);

test('text a spreadsheet would run as a formula is disarmed', () => {
  const [row] = lines(receipt({ vendor: '=HYPERLINK("http://evil.example","x")', notes: '@SUM(1)', category_name: '+1' }));
  assert.equal(row, `Expense,2026-03-01,"'=HYPERLINK(""http://evil.example"",""x"")",,18,'+1,10.00,0.80,Yes,'@SUM(1),USD`);
});

test('a negative amount is still a number, and the currency is named', () => {
  assert.equal(lines(receipt({ total_cents: -500, tax_cents: null, currency: 'EUR' }))[0], 'Expense,2026-03-01,Staples,,18,Office Expense,-5.00,0.00,Yes,,EUR');
});

test('a line break inside a note stays inside its cell', () => {
  assert.ok(buildReceiptsCSV(2026, [receipt({ notes: 'a\rb' })], []).includes('"a\rb"'));
});
