// How many receipts reach Claude? Replays real card purchases, in date order,
// through the real categorize-receipt handler, starting from an empty cache.
//
//   node bench/replay.ts tune
//
// Claude itself is replaced by a counter, so this measures calls, not cost or
// accuracy (bench/live.ts does that). Only a confident answer enters the shared
// cache, and how often Claude is unsure is unknown here, so the result is shown
// for several shares of vendors it might be unsure about.
import { existsSync, readFileSync } from 'node:fs';
import { createCategorizeReceiptHandler } from '../functions/categorize-receipt/handler.ts';
import { normalizeVendor } from '../functions/_shared/types.ts';
import { FakeSupabase, post, SERVICE_KEY, stubFetch } from '../functions/_tests/fakeSupabase.ts';

type Purchase = { date: string; vendor: string; cents: number; mcc: string };

const USER = '11111111-1111-4111-8111-111111111111';
const RECEIPT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CATEGORY = { id: 'c0000000-0000-4000-8000-000000000001', name: 'Supplies', schedule_c_line: '22', is_system: true };

export function readPurchases(period: string): Purchase[] {
  const file = new URL(`data/${period}.jsonl`, import.meta.url);
  if (!existsSync(file)) {
    console.error('No data yet. Run this first: node bench/download.mjs');
    process.exit(1);
  }
  return readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map((line) => {
      const [date, vendor, cents, mcc] = JSON.parse(line);
      return { date, vendor, cents, mcc };
    });
}

/** A steady pseudo-random number in [0, 1) for a vendor, so runs repeat exactly. */
export function roll(key: string): number {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return ((hash ^ (hash >>> 15)) >>> 0) / 2 ** 32;
}

/** For each purchase in order: did the handler call Claude? */
async function replay(purchases: Purchase[], unsureShare: number): Promise<boolean[]> {
  const db = new FakeSupabase();
  db.tables.categories = [CATEGORY];
  let confidence = 0.95;
  const claude = stubFetch(() =>
    Response.json({ content: [{ type: 'text', text: JSON.stringify({ category_number: 1, confidence }) }] }),
  );
  const handle = createCategorizeReceiptHandler({
    admin: db,
    serviceRoleKey: SERVICE_KEY,
    anthropicApiKey: 'not-a-real-key',
    categorizeDailyLimit: Infinity,
    fetch: claude.fetch,
  });

  // The handler looks up one vendor per receipt, so the fake database only needs
  // that vendor's rows loaded. Without this every lookup would scan them all.
  const cacheRows = new Map<string, FakeSupabase['tables'][string]>();
  const called: boolean[] = [];
  for (const { vendor, cents } of purchases) {
    const key = normalizeVendor(vendor);
    if (!cacheRows.has(key)) cacheRows.set(key, []);
    db.tables.vendor_cache = cacheRows.get(key)!;
    db.tables.receipts = [{ id: RECEIPT, user_id: USER, vendor, total_cents: cents, category_id: null }];
    db.rpcCalls.length = 0;
    claude.calls.length = 0;
    confidence = roll(key) < unsureShare ? 0.5 : 0.95;

    const res = await handle(post({ receipt_id: RECEIPT }, SERVICE_KEY));
    if (res.status !== 200) throw new Error(`"${vendor}": HTTP ${res.status}`);
    called.push(claude.calls.length > 0);
  }
  return called;
}

/** Share of receipts in keys where one card-network category clearly isn't shared. */
function mixedShare(purchases: Purchase[]): number {
  const byKey = new Map<string, Map<string, number>>();
  for (const { vendor, mcc } of purchases) {
    const key = normalizeVendor(vendor);
    const counts = byKey.get(key) ?? new Map<string, number>();
    counts.set(mcc, (counts.get(mcc) ?? 0) + 1);
    byKey.set(key, counts);
  }
  let minority = 0;
  for (const counts of byKey.values()) {
    const sizes = [...counts.values()];
    minority += sizes.reduce((a, b) => a + b, 0) - Math.max(...sizes);
  }
  return minority / purchases.length;
}

const percent = (share: number) => `${(share * 100).toFixed(1)}%`;
const skipped = (called: boolean[]) => called.filter((c) => !c).length / called.length;

if (import.meta.main) {
  const period = process.argv[2] ?? 'tune';
  const purchases = readPurchases(period);
  const spellings = new Set(purchases.map((p) => p.vendor)).size;
  const keys = new Set(purchases.map((p) => normalizeVendor(p.vendor))).size;
  console.log(`${period}: ${purchases.length} purchases, ${spellings} vendor spellings, ${keys} cache keys`);
  console.log(`Receipts outside their key's main merchant category: ${percent(mixedShare(purchases))}\n`);

  console.log('If Claude is unsure about   Receipts that skip Claude   First 1,000   Last 10,000');
  for (const share of [0, 0.1, 0.2, 0.3]) {
    const called = await replay(purchases, share);
    console.log(
      [
        `${percent(share)} of vendors`.padEnd(28),
        percent(skipped(called)).padEnd(28),
        percent(skipped(called.slice(0, 1_000))).padEnd(14),
        percent(skipped(called.slice(-10_000))),
      ].join(''),
    );
  }
}
