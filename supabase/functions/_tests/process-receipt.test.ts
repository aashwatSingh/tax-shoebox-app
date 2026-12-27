// Run: node --test supabase/functions/_tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createProcessReceiptHandler,
  OCR_FAILED_MESSAGE,
  OCR_LIMIT_MESSAGE,
  STALE_CLAIM_MS,
} from '../process-receipt/handler.ts';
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

function setup(opts: { status?: string | null; limit?: number } = {}) {
  const db = new FakeSupabase();
  db.users = { 'alice-jwt': ALICE, 'bob-jwt': BOB };
  db.tables.receipts.push({
    id: RECEIPT,
    user_id: ALICE,
    image_path: `${ALICE}/r1.jpg`,
    ocr_status: opts.status === undefined ? 'pending' : opts.status,
    ocr_error: null,
    vendor: null,
    total_cents: null,
    tax_cents: null,
    txn_date: null,
  });
  db.storageObjects[`${ALICE}/r1.jpg`] = new Blob([new Uint8Array([1, 2, 3])], {
    type: 'image/jpeg',
  });
  const mindee = stubFetch(() =>
    Response.json({
      document: {
        inference: {
          prediction: {
            supplier_name: { value: 'Office Depot #221', confidence: 0.93 },
            total_amount: { value: 42.5 },
            date: { value: '2026-03-04' },
            line_items: [{ description: 'Paper', quantity: 1, unit_price: 42.5, total_amount: 42.5 }],
          },
        },
      },
    }),
  );
  return { db, mindee, handler: makeHandler(db, mindee.fetch, opts.limit) };
}

function makeHandler(
  db: FakeSupabase,
  f: typeof fetch,
  limit = 50,
  timeoutMs?: number,
  waitUntil?: ((p: Promise<unknown>) => void) | null,
) {
  return createProcessReceiptHandler({
    admin: db,
    serviceRoleKey: SERVICE_KEY,
    mindeeApiKey: 'mindee-test-key',
    ocrDailyLimit: limit,
    fetch: f,
    mindeeTimeoutMs: timeoutMs,
    waitUntil,
  });
}

test('categorize chain is handed to EdgeRuntime.waitUntil when it exists', async () => {
  const { db, mindee } = setup();
  const held: Promise<unknown>[] = [];
  const original = (globalThis as any).EdgeRuntime;
  (globalThis as any).EdgeRuntime = { waitUntil: (p: Promise<unknown>) => held.push(p) };
  try {
    // waitUntil left undefined, so the handler must find the global itself
    const handler = makeHandler(db, mindee.fetch);
    const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
    assert.equal(res.status, 200);
    assert.equal(held.length, 1, 'background promise registered with the runtime');
    await held[0];
    assert.deepEqual(db.invoked, [{ name: 'categorize-receipt', body: { receipt_id: RECEIPT } }]);
  } finally {
    (globalThis as any).EdgeRuntime = original;
  }
});

test('without EdgeRuntime the categorize call is awaited before responding', async () => {
  const { db, mindee } = setup();
  let invokedBeforeResponse = false;
  const handler = makeHandler(db, mindee.fetch, 50, undefined, null);
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  invokedBeforeResponse = db.invoked.length === 1;
  assert.equal(res.status, 200);
  assert.ok(invokedBeforeResponse);
});

for (const mode of ['error', 'throw'] as const) {
  test(`categorize invoke that ${mode === 'throw' ? 'throws' : 'returns an error'} is logged; OCR still succeeds`, async () => {
    const { db, mindee } = setup();
    db.invokeMode = mode;
    const handler = makeHandler(db, mindee.fetch, 50, undefined, null);
    const { result: res, logs } = await captureErrors(() => handler(post({ receipt_id: RECEIPT }, 'alice-jwt')));
    assert.equal(res.status, 200);
    assert.equal(db.receipt(RECEIPT).ocr_status, 'done');
    assert.match(logs, mode === 'throw' ? /network down/ : /FunctionsHttpError 503/);
  });
}

test('rejects a request with no Authorization header', async () => {
  const { handler, mindee } = setup();
  const res = await handler(post({ receipt_id: RECEIPT }));
  assert.equal(res.status, 401);
  assert.equal(mindee.calls.length, 0);
});

test('rejects the anon key / any token Supabase Auth does not recognise', async () => {
  const { handler, mindee } = setup();
  const res = await handler(post({ receipt_id: RECEIPT }, 'eyJ-anon-key'));
  assert.equal(res.status, 401);
  assert.equal(mindee.calls.length, 0);
});

test("403 when a signed-in user targets someone else's receipt; nothing is touched", async () => {
  const { db, handler, mindee } = setup();
  const res = await handler(post({ receipt_id: RECEIPT }, 'bob-jwt'));
  assert.equal(res.status, 403);
  assert.equal(mindee.calls.length, 0);
  assert.equal(db.receipt(RECEIPT).ocr_status, 'pending');
  assert.equal(db.quotaCalls('ocr').length, 0, 'no quota spent on a forbidden call');
});

test('owner can process their receipt; Mindee call carries a timeout signal', async () => {
  const { db, handler, mindee } = setup();
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal(res.status, 200);
  const r = db.receipt(RECEIPT);
  assert.equal(r.ocr_status, 'done');
  assert.equal(r.vendor, 'Office Depot #221');
  assert.equal(r.total_cents, 4250);
  assert.equal(mindee.calls.length, 1);
  assert.ok(mindee.calls[0].init.signal instanceof AbortSignal);
  assert.equal(db.tables.receipt_line_items.length, 1);
  assert.deepEqual(db.invoked, [{ name: 'categorize-receipt', body: { receipt_id: RECEIPT } }]);
  assert.equal(db.quotaCalls('ocr')[0].args.p_user_id, ALICE);
});

test('internal service-role call is accepted and charged to the owner', async () => {
  const { db, handler } = setup();
  const res = await handler(post({ receipt_id: RECEIPT }, SERVICE_KEY));
  assert.equal(res.status, 200);
  assert.equal(db.receipt(RECEIPT).ocr_status, 'done');
  assert.equal(db.quotaCalls('ocr')[0].args.p_user_id, ALICE);
});

for (const [label, path] of [
  ["another user's folder", `${BOB}/bobs-receipt.jpg`],
  ['a parent-directory hop', `${ALICE}/../${BOB}/bobs-receipt.jpg`],
  ['the bucket root', 'loose-file.jpg'],
  ['a backslash path', `${ALICE}\\..\\${BOB}\\x.jpg`],
  // The URL parser turns these into "..", so they must not get through
  ['a percent-encoded parent hop (%2e%2e)', `${ALICE}/%2e%2e/${BOB}/bobs-receipt.jpg`],
  ['a mixed-case encoded hop (.%2E)', `${ALICE}/.%2E/${BOB}/bobs-receipt.jpg`],
  ['an encoded slash (%2F)', `${ALICE}/..%2F${BOB}%2Fbobs-receipt.jpg`],
  ['a query string', `${ALICE}/x.jpg?/../../${BOB}/bobs-receipt.jpg`],
  ['a fragment', `${ALICE}/x.jpg#`],
  ['a dot-only file name', `${ALICE}/...`],
  ['a nested folder', `${ALICE}/sub/x.jpg`],
] as const) {
  test(`image_path pointing at ${label} is refused before any download`, async () => {
    const { db, handler, mindee } = setup();
    db.storageObjects[`${BOB}/bobs-receipt.jpg`] = new Blob(['bob']);
    db.receipt(RECEIPT).image_path = path; // owner-writable through receipts RLS
    const { result: res } = await captureErrors(() => handler(post({ receipt_id: RECEIPT }, 'alice-jwt')));
    assert.equal(res.status, 400);
    assert.equal(mindee.calls.length, 0);
    assert.equal(db.quotaCalls('ocr').length, 0);
    assert.equal(db.receipt(RECEIPT).ocr_status, 'pending');
  });
}

test('malformed receipt_id is a 400, not a database error', async () => {
  const { handler } = setup();
  const res = await handler(post({ receipt_id: "x' or 1=1" }, 'alice-jwt'));
  assert.equal(res.status, 400);
});

test('already-done receipt is not re-run without force', async () => {
  const { db, handler, mindee } = setup({ status: 'done' });
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).skipped, 'already_processed');
  assert.equal(mindee.calls.length, 0);
  assert.equal(db.quotaCalls('ocr').length, 0);
});

test('owner can force a re-run of a done receipt', async () => {
  const { db, handler, mindee } = setup({ status: 'done' });
  const res = await handler(post({ receipt_id: RECEIPT, force: true }, 'alice-jwt'));
  assert.equal(res.status, 200);
  assert.equal(mindee.calls.length, 1);
  assert.equal(db.receipt(RECEIPT).ocr_status, 'done');
});

test('force from an internal service-role call is ignored', async () => {
  const { handler, mindee } = setup({ status: 'done' });
  const res = await handler(post({ receipt_id: RECEIPT, force: true }, SERVICE_KEY));
  assert.equal((await res.json()).skipped, 'already_processed');
  assert.equal(mindee.calls.length, 0);
});

test('a receipt already processing is a 409 and costs nothing', async () => {
  const { db, handler, mindee } = setup({ status: 'processing' });
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal(res.status, 409);
  assert.equal(mindee.calls.length, 0);
  assert.equal(db.quotaCalls('ocr').length, 0);
});

test('failed receipts can be retried without force', async () => {
  const { db, handler, mindee } = setup({ status: 'failed' });
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal(res.status, 200);
  assert.equal(mindee.calls.length, 1);
  assert.equal(db.receipt(RECEIPT).ocr_status, 'done');
});

test('daily OCR cap: 429 once reached, Mindee not called, receipt marked failed so it can be retried', async () => {
  const { db, handler, mindee } = setup({ limit: 1 });
  db.quotaUsage[`${ALICE}:ocr`] = 1;
  const res = await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal(res.status, 429);
  assert.equal(mindee.calls.length, 0);
  assert.equal(db.receipt(RECEIPT).ocr_status, 'failed');
  assert.equal(db.receipt(RECEIPT).ocr_error, OCR_LIMIT_MESSAGE);
});

test('a forced re-run over the cap leaves a finished receipt finished', async () => {
  for (const status of ['done', 'manual']) {
    const { db, handler, mindee } = setup({ status, limit: 0 });
    assert.equal((await handler(post({ receipt_id: RECEIPT, force: true }, 'alice-jwt'))).status, 429);
    assert.equal(mindee.calls.length, 0);
    assert.equal(db.receipt(RECEIPT).ocr_status, status);
  }
});

for (const force of [false, true]) {
  test(`60 calls at once${force ? ', all forced' : ''}: one paid scan, one counted against the cap`, async () => {
    const { db, mindee } = setup({ status: force ? 'done' : 'pending' });
    // Hold every call after it has read the receipt, so all of them race for the claim
    let waiting = 0;
    let open = () => {};
    const gate = new Promise<void>((resolve) => (open = resolve));
    const from = db.from.bind(db);
    db.from = (table: string) => {
      const query = from(table);
      const maybeSingle = query.maybeSingle.bind(query);
      query.maybeSingle = () => {
        const run = maybeSingle();
        if (waiting >= 60) return run;
        if (++waiting === 60) open();
        const loaded = Promise.resolve(run);
        return { then: (ok: any, no: any) => loaded.then(async (r) => (await gate, r)).then(ok, no) } as any;
      };
      return query;
    };
    const handler = makeHandler(db, mindee.fetch);
    const codes = await Promise.all(
      Array.from({ length: 60 }, async () => (await handler(post({ receipt_id: RECEIPT, force }, 'alice-jwt'))).status),
    );
    assert.equal(codes.filter((c) => c === 200).length, 1);
    assert.equal(codes.filter((c) => c === 409).length, 59);
    assert.equal(mindee.calls.length, 1);
    assert.equal(db.quotaUsage[`${ALICE}:ocr`], 1);
  });
}

test('a scan whose worker died can be started again, but not while it may still be running', async () => {
  const { db, handler, mindee } = setup({ status: 'processing' });
  db.receipt(RECEIPT).updated_at = new Date(Date.now() - STALE_CLAIM_MS + 5_000).toISOString();
  assert.equal((await handler(post({ receipt_id: RECEIPT, force: true }, 'alice-jwt'))).status, 409);
  db.receipt(RECEIPT).updated_at = new Date(Date.now() - STALE_CLAIM_MS - 5_000).toISOString();
  assert.equal((await handler(post({ receipt_id: RECEIPT }, 'alice-jwt'))).status, 200);
  assert.equal(mindee.calls.length, 1);
  assert.equal(db.receipt(RECEIPT).ocr_status, 'done');
});

const prediction = (p: object) => stubFetch(() => Response.json({ document: { inference: { prediction: p } } }));

test("a date that doesn't exist is dropped, and the rest of the scan is kept", async () => {
  const { db } = setup();
  const mindee = prediction({ supplier_name: { value: 'Shell' }, total_amount: { value: 20 }, date: { value: '2026-02-30' } });
  assert.equal((await makeHandler(db, mindee.fetch)(post({ receipt_id: RECEIPT }, 'alice-jwt'))).status, 200);
  const r = db.receipt(RECEIPT);
  assert.deepEqual([r.vendor, r.total_cents, r.txn_date], ['Shell', 2000, null]);
});

test('the scanned currency goes with the scanned total, never with one the user typed', async () => {
  const yen = prediction({ total_amount: { value: 5000 }, locale: { currency: 'JPY' } });
  const scanned = setup().db;
  await makeHandler(scanned, yen.fetch)(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal(scanned.receipt(RECEIPT).currency, 'JPY');

  const typed = setup().db;
  Object.assign(typed.receipt(RECEIPT), { total_cents: 3325, currency: 'USD' });
  await makeHandler(typed, yen.fetch)(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.deepEqual([typed.receipt(RECEIPT).total_cents, typed.receipt(RECEIPT).currency], [3325, 'USD']);
});

test('quota check failing closes the door (503) instead of calling Mindee', async () => {
  const { db, handler, mindee } = setup();
  db.quotaRpcFails = true;
  const { result: res } = await captureErrors(() => handler(post({ receipt_id: RECEIPT }, 'alice-jwt')));
  assert.equal(res.status, 503);
  assert.equal(mindee.calls.length, 0);
  assert.equal(db.receipt(RECEIPT).ocr_status, 'failed');
});

test('Mindee error body is logged server-side, never returned or stored', async () => {
  const { db } = setup();
  const leaky = stubFetch(() => new Response('upstream says: account acct_SECRET123 over limit', { status: 500 }));
  const handler = makeHandler(db, leaky.fetch);
  const { result: res, logs } = await captureErrors(() =>
    handler(post({ receipt_id: RECEIPT }, 'alice-jwt')),
  );
  const text = await res.text();
  assert.equal(res.status, 502);
  assert.ok(!text.includes('SECRET123'), 'response must not echo upstream body');
  assert.ok(!text.includes('Mindee'), 'response must not name the provider error');
  assert.equal(db.receipt(RECEIPT).ocr_status, 'failed');
  assert.equal(db.receipt(RECEIPT).ocr_error, OCR_FAILED_MESSAGE);
  assert.match(logs, /SECRET123/, 'raw cause must reach the server log');
});

test('Mindee hanging is cut off by the timeout and the receipt is marked failed', async () => {
  const { db } = setup();
  const hang = hangingFetch();
  const handler = makeHandler(db, hang.fetch, 50, 25);
  const started = Date.now();
  const { result: res, logs } = await captureErrors(() =>
    handler(post({ receipt_id: RECEIPT }, 'alice-jwt')),
  );
  assert.equal(res.status, 502);
  assert.ok(Date.now() - started < 2000);
  assert.equal(db.receipt(RECEIPT).ocr_status, 'failed');
  assert.match(logs, /TimeoutError/);
});

test('an edit made while OCR is running is kept', async () => {
  const { db } = setup();
  const mindee = stubFetch(() => {
    Object.assign(db.receipt(RECEIPT), { vendor: 'My Vendor', total_cents: 999 });
    return Response.json({
      document: { inference: { prediction: { supplier_name: { value: 'OCR Vendor' }, total_amount: { value: 12.5 }, date: { value: '2026-03-01' } } } },
    });
  });
  const res = await makeHandler(db, mindee.fetch)(post({ receipt_id: RECEIPT }, 'alice-jwt'));
  assert.equal(res.status, 200);
  const r = db.receipt(RECEIPT);
  assert.deepEqual([r.vendor, r.total_cents, r.txn_date], ['My Vendor', 999, '2026-03-01']);
});

test('database load error is logged, client gets a generic message', async () => {
  const { db, handler } = setup();
  db.failNext = { table: 'receipts', op: 'select', error: { message: 'relation "receipts" secret detail' } };
  const { result: res, logs } = await captureErrors(() =>
    handler(post({ receipt_id: RECEIPT }, 'alice-jwt')),
  );
  assert.equal(res.status, 500);
  assert.ok(!(await res.text()).includes('secret detail'));
  assert.match(logs, /secret detail/);
});
