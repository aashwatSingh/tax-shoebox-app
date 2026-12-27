import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeScheduleC, monthlyTotals, mileageDeductionCents, mileageRateOn } from '../scheduleC.ts';

const MILE = 1609.344;
const receipt = (over: object) =>
  ({ is_business: true, total_cents: 10_000, category_line: '18', txn_date: '2026-03-01', ...over }) as never;

test('the 2026 mileage rate changes on July 1', () => {
  assert.equal(mileageRateOn('2026-06-30'), 72.5);
  assert.equal(mileageRateOn('2026-07-01'), 76);
  assert.equal(mileageRateOn('2025-12-31'), 70);
  assert.equal(mileageRateOn('2024-05-05'), 67);
});

test('miles on both sides of a rate change each get their own rate', () => {
  const trips = [
    { date: '2026-06-30', meters: 100 * MILE },
    { date: '2026-07-01', meters: 100 * MILE },
  ];
  assert.equal(mileageDeductionCents(trips), 7_250 + 7_600);
  assert.equal(mileageDeductionCents([]), 0);
});

test('meals count at 50%, personal receipts not at all, and net profit adds up', () => {
  const s = computeScheduleC({
    year: 2026,
    grossIncomeCents: 1_000_000,
    businessTrips: [{ date: '2026-02-01', meters: 10 * MILE }],
    receipts: [
      receipt({ category_line: '24b', total_cents: 5_001 }),
      receipt({ category_line: '18' }),
      receipt({ category_line: '18', total_cents: 2_500 }),
      receipt({ is_business: false, total_cents: 99_999 }),
      receipt({ category_line: null, total_cents: 300 }),
    ],
  });
  assert.deepEqual(
    s.lines.map((l) => [l.scheduleCLine, l.grossCents, l.deductibleCents, l.receiptCount]),
    [
      ['18', 12_500, 12_500, 2],
      ['24b', 5_001, 2_501, 1],
      ['unc', 300, 300, 1],
    ],
  );
  assert.equal(s.vehicleDeductionCents, 725);
  assert.equal(s.netProfitCents, 1_000_000 - 12_500 - 2_501 - 300 - 725);
});

test('a receipt in another currency is counted, not added as if it were dollars', () => {
  const receipts = [
    receipt({ total_cents: 2_000, currency: 'USD' }),
    receipt({ total_cents: 3_000, currency: null }),
    receipt({ total_cents: 500_000, currency: 'JPY' }),
    receipt({ total_cents: 700, currency: 'EUR', is_business: false }),
  ];
  const s = computeScheduleC({ year: 2026, grossIncomeCents: 0, businessTrips: [], receipts });
  assert.equal(s.totalDeductionsCents, 5_000);
  assert.equal(s.totalExpensesCents, 5_000);
  assert.equal(s.foreignCurrencyCount, 1);
  assert.equal(monthlyTotals(receipts, 2026)[2], 5_000);
});
