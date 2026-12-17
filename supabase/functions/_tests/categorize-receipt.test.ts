// Run: node --test supabase/functions/_tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORY_ERROR_LIMIT,
  CATEGORY_ERROR_UNAVAILABLE,
  createCategorizeReceiptHandler,
} from '../categorize-receipt/handler.ts';
import {
  captureErrors,
  FakeSupabase,
  hangingFetch,
  post,
  SERVICE_KEY,
  stubFetch,
} from './fakeSupabase.ts';

const ALICE = '11111111-1111-4111-8111-111111111111';
const BOB = '22222222-2222-4222-8222-222222222222';
const RECEIPT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CAT_OFFICE = 'c0000000-0000-4000-8000-000000000001';
const CAT_OTHER = 'c0000000-0000-4000-8000-000000000002';
const CAT_MEALS = 'c0000000-0000-4000-8000-000000000003';

function claudeSays(text: string) {
  return stubFetch(() => Response.json({ content: [{ type: 'text', text }] }));
}

function setup(opts: { vendor?: string; vendorNorm?: string | null; limit?: number } = {}) {
  const db = new FakeSupabase();
  db.users = { 'alice-jwt': ALICE, 'bob-jwt': BOB };
  db.tables.categories.push(
    { id: CAT_OFFICE, name: 'Office Expense', schedule_c_line: '18', description: null, is_system: true, user_id: null },
    { id: CAT_OTHER, name: 'Other Expenses', schedule_c_line: '27a', description: null, is_system: true, user_id: null },
    { id: CAT_MEALS, name: 'Meals', schedule_c_line: '24b', description: null, is_system: true, user_id: null },
  );
  db.tables.receipts.push({
    id: RECEIPT,
    user_id: ALICE,
    vendor: opts.vendor ?? 'Office Depot #221',
    vendor_normalized: opts.vendorNorm === undefined ? 'office depot' : opts.vendorNorm,
    total_cents: 4250,
    category_id: null,
    category_error: null,
  });
  const claude = claudeSays('{"category_number": 1, "confidence": 0.92, "reasoning": "Office supplies"}');
  return { db, claude, handler: makeHandler(db, claude.fetch, opts.limit) };
}

function makeHandler(db: FakeSupabase, f: typeof fetch, limit = 100, timeoutMs?: number) {
  return createCategorizeReceiptHandler({
    admin: db,
    serviceRoleKey: SERVICE_KEY,
    anthropicApiKey: 'anthropic-test-key',
    categorizeDailyLimit: limit,
    fetch: f,
    anthropicTimeoutMs: timeoutMs,
  });
}

test('rejects unauthenticated calls', async () => {
  const { handler, claude } = setup();
  assert.equal((await handler(post({ receipt_id: RECEIPT }))).status, 401);
  assert.equal((await handler(post({ receipt_id: RECEIPT }, 'not-a-real-jwt'))).status, 401);
  assert.equal(claude.calls.length, 0);
});

test("403 for another user's receipt; Claude not called, nothing written", async () => {
  const { db, handler, claude } = setup();
  const res = await handler(post({ receipt_id: RECEIPT }, 'bob-jwt'));
  assert.equal(res.status, 403);
  assert.equal(claude.calls.length, 0);
  assert.equal(db.receipt(RECEIPT).category_id, null);
  assert.equal(db.quotaCalls('categorize').length, 0);
});

test('internal service-role call is accepted (process-receipt / inbound-email chain)', async () => {
  const { db, handler } = setup();
  const res = await handler(post({ receipt_id: RECEIPT }, SERVICE_KEY));
  assert.equal(res.status, 200);
  assert.equal(db.receipt(RECEIPT).category_id, CAT_OFFICE);
});

test('vendor that normalizes to empty returns no_vendor: no Claude, no empty cache key', async () => {
  const { db, handler, claude } = setup({ vendor: '#1234', vendorNorm: null });
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal((await res.json()).skipped, 'no_vendor');
  assert.equal(claude.calls.length, 0);
  assert.equal(db.tables.vendor_cache.length, 0);
});

test('stored empty vendor_normalized also returns no_vendor', async () => {
  const { handler, claude } = setup({ vendor: '***', vendorNorm: '' });
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal((await res.json()).skipped, 'no_vendor');
  assert.equal(claude.calls.length, 0);
});

test('user override in the cache wins and short-circuits before Claude', async () => {
  const { db, handler, claude } = setup();
  db.tables.vendor_cache.push(
    { user_id: null, vendor_normalized: 'office depot', category_id: CAT_OFFICE, confidence: 0.9 },
    { user_id: ALICE, vendor_normalized: 'office depot', category_id: CAT_MEALS, confidence: 1 },
  );
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal((await res.json()).guess.source, 'cache_user');
  assert.equal(db.receipt(RECEIPT).category_id, CAT_MEALS);
  assert.equal(claude.calls.length, 0);
  assert.equal(db.quotaCalls('categorize').length, 0, 'cache hits cost no quota');
});

test('global cache hit short-circuits before Claude', async () => {
  const { db, handler, claude } = setup();
  db.tables.vendor_cache.push({ user_id: null, vendor_normalized: 'office depot', category_id: CAT_OFFICE, confidence: 0.9 });
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal((await res.json()).guess.source, 'cache_global');
  assert.equal(claude.calls.length, 0);
});

test('Claude success: category applied, error cleared, one global cache row, timeout signal sent', async () => {
  const { db, handler, claude } = setup();
  db.receipt(RECEIPT).category_error = CATEGORY_ERROR_UNAVAILABLE;
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal(res.status, 200);
  const r = db.receipt(RECEIPT);
  assert.equal(r.category_id, CAT_OFFICE);
  assert.equal(r.category_error, null);
  assert.ok(claude.calls[0].init.signal instanceof AbortSignal);
  assert.equal(db.tables.vendor_cache.length, 1);
  assert.equal(db.tables.vendor_cache[0].user_id, null);
});

test('a racing request that cached the vendor first is not an error (23505 swallowed)', async () => {
  const { db, handler } = setup();
  db.beforeInsert = (table) => {
    if (table === 'vendor_cache' && db.tables.vendor_cache.length === 0) {
      db.tables.vendor_cache.push({ user_id: null, vendor_normalized: 'office depot', category_id: CAT_OFFICE });
    }
  };
  const { result: res, logs } = await captureErrors(() => handler(post({ receipt_id: RECEIPT }, 'alice-jwt')));
  assert.equal(res.status, 200);
  assert.equal(db.tables.vendor_cache.length, 1, 'still exactly one global row');
  assert.equal(logs, '', 'a duplicate is expected, not logged as a failure');
});

test('low-confidence Claude answer is applied but not cached globally', async () => {
  const db = setup().db;
  const handler = makeHandler(db, claudeSays('{"category_number": 3, "confidence": 0.4}').fetch);
  await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal(db.receipt(RECEIPT).category_id, CAT_MEALS);
  assert.equal(db.tables.vendor_cache.length, 0);
});

for (const [label, makeFetch, logPattern] of [
  ['Anthropic 429', () => stubFetch(() => new Response('{"error":{"type":"rate_limit_error","message":"org-SECRET"}}', { status: 429 })), /429.*SECRET/],
  ['Anthropic 529 overloaded', () => stubFetch(() => new Response('overloaded org-SECRET', { status: 529 })), /529.*SECRET/],
  ['prose instead of JSON', () => claudeSays('I think it is office stuff org-SECRET'), /no JSON.*SECRET/],
  ['malformed JSON', () => claudeSays('{"category_number": 1, org-SECRET}'), /invalid JSON.*SECRET/],
  ['out-of-range category number', () => claudeSays('{"category_number": 99, "confidence": 0.9, "x": "org-SECRET"}'), /invalid category number: 99/],
] as const) {
  test(`${label}: no "Other Expenses", category stays null, error recorded, generic 503`, async () => {
    const { db } = setup();
    const handler = makeHandler(db, makeFetch().fetch);
    const { result: res, logs } = await captureErrors(() => handler(post({ receipt_id: RECEIPT }, 'alice-jwt')));
    const body = await res.json();
    assert.equal(res.status, 503);
    assert.equal(body.retryable, true);
    assert.ok(!JSON.stringify(body).includes('SECRET'), 'upstream text must not reach the client');
    assert.match(logs, logPattern, 'the real cause must reach the server log');
    const r = db.receipt(RECEIPT);
    assert.equal(r.category_id, null);
    assert.notEqual(r.category_id, CAT_OTHER);
    assert.equal(r.category_error, CATEGORY_ERROR_UNAVAILABLE);
    assert.equal(db.tables.vendor_cache.length, 0);
  });
}

test('Claude hanging is cut off by the timeout', async () => {
  const { db } = setup();
  const handler = makeHandler(db, hangingFetch().fetch, 100, 25);
  const { result: res, logs } = await captureErrors(() => handler(post({ receipt_id: RECEIPT }, 'alice-jwt')));
  assert.equal(res.status, 503);
  assert.equal(db.receipt(RECEIPT).category_id, null);
  assert.match(logs, /TimeoutError/);
});

test('after a transient failure, the next call retries and succeeds', async () => {
  const { db } = setup();
  let attempt = 0;
  const flaky = stubFetch(() =>
    ++attempt === 1
      ? new Response('busy', { status: 429 })
      : Response.json({ content: [{ type: 'text', text: '{"category_number": 1, "confidence": 0.95}' }] }),
  );
  const handler = makeHandler(db, flaky.fetch);
  const first = await captureErrors(() => handler(post({ receipt_id: RECEIPT }, 'alice-jwt')));
  assert.equal(first.result.status, 503);
  const second = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal(second.status, 200);
  assert.equal(db.receipt(RECEIPT).category_id, CAT_OFFICE);
  assert.equal(db.receipt(RECEIPT).category_error, null);
});

test('daily Claude cap: 429, Claude not called, reason recorded', async () => {
  const { db, handler, claude } = setup({ limit: 2 });
  db.quotaUsage[`${ALICE}:categorize`] = 2;
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal(res.status, 429);
  assert.equal(claude.calls.length, 0);
  assert.equal(db.receipt(RECEIPT).category_error, CATEGORY_ERROR_LIMIT);
  assert.equal(db.receipt(RECEIPT).category_id, null);
});

test('quota check failing closes the door (503) instead of calling Claude', async () => {
  const { db, handler, claude } = setup();
  db.quotaRpcFails = true;
  const { result: res } = await captureErrors(() => handler(post({ receipt_id: RECEIPT }, 'alice-jwt')));
  assert.equal(res.status, 503);
  assert.equal(claude.calls.length, 0);
});

test('already-categorized receipt is skipped', async () => {
  const { db, handler, claude } = setup();
  db.receipt(RECEIPT).category_id = CAT_MEALS;
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal((await res.json()).skipped, 'already_categorized');
  assert.equal(claude.calls.length, 0);
});
