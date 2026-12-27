import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRevenueCatHandler } from '../revenuecat-webhook/handler.ts';
import { FakeSupabase, post } from './fakeSupabase.ts';

const ALICE = '11111111-1111-4111-8111-111111111111';
const SECRET = 'revenuecat-secret';
const NOW = Date.UTC(2026, 11, 1);
const DAY = 86_400_000;

function setup(allowSandbox = false) {
  const db = new FakeSupabase();
  db.rpcResults.apply_subscription_event = { data: true, error: null };
  const handler = createRevenueCatHandler({ admin: db, webhookAuth: SECRET, allowSandbox, now: () => NOW });
  const send = (event: object, token = SECRET) =>
    handler(
      post({ event: { app_user_id: ALICE, event_timestamp_ms: NOW, expiration_at_ms: NOW + 30 * DAY, ...event } }, token),
    );
  const applied = () => db.rpcCalls.map((c) => c.args.p_status);
  return { db, send, applied };
}

test('only RevenueCat, with the shared secret, gets in', async () => {
  const { send, applied } = setup();
  assert.equal((await send({ type: 'INITIAL_PURCHASE' }, 'wrong')).status, 401);
  assert.deepEqual(applied(), []);
});

test('each event leads to the right status', async () => {
  const cases: Array<[object, string]> = [
    [{ type: 'INITIAL_PURCHASE', period_type: 'TRIAL' }, 'trialing'],
    [{ type: 'INITIAL_PURCHASE', period_type: 'NORMAL' }, 'active'],
    [{ type: 'RENEWAL' }, 'active'],
    [{ type: 'UNCANCELLATION' }, 'active'],
    [{ type: 'BILLING_ISSUE' }, 'in_grace'],
    [{ type: 'EXPIRATION' }, 'expired'],
    // Cancelled mid-trial: still a trial until it ends
    [{ type: 'CANCELLATION', period_type: 'TRIAL' }, 'trialing'],
    // Refunded: the period is already over
    [{ type: 'CANCELLATION', expiration_at_ms: NOW - 1 }, 'expired'],
  ];
  for (const [event, status] of cases) {
    const { send, applied } = setup();
    assert.equal((await send(event)).status, 200);
    assert.deepEqual(applied(), [status], JSON.stringify(event));
  }
});

test('events that do not change access are acknowledged and write nothing', async () => {
  for (const type of ['TEST', 'TRANSFER', 'SUBSCRIPTION_PAUSED', 'PRODUCT_CHANGE', 'INVOICE_ISSUANCE', 'SOMETHING_NEW']) {
    const { send, applied } = setup();
    assert.equal((await send({ type })).status, 200);
    assert.deepEqual(applied(), [], type);
  }
});

test('the grace period sets the end date during a billing issue', async () => {
  const { db, send } = setup();
  await send({ type: 'BILLING_ISSUE', grace_period_expiration_at_ms: NOW + 16 * DAY });
  assert.equal(db.rpcCalls[0].args.p_period_end, new Date(NOW + 16 * DAY).toISOString());
});

test('anonymous, deleted and out-of-date cases answer 200 so RevenueCat stops retrying', async () => {
  const { db, send } = setup();
  const skipped = async (event: object) => {
    const res = await send(event);
    assert.equal(res.status, 200);
    return (await res.json()).skipped;
  };
  assert.equal(await skipped({ type: 'RENEWAL', app_user_id: '$RCAnonymousID:1' }), 'anonymous_user');
  db.rpcResults.apply_subscription_event = { data: false, error: null };
  assert.equal(await skipped({ type: 'RENEWAL' }), 'older_than_current');
  db.rpcResults.apply_subscription_event = { data: null, error: { code: '23503', message: 'fk' } };
  assert.equal(await skipped({ type: 'RENEWAL' }), 'deleted_user');
});

test('malformed payloads are refused', async () => {
  const { send } = setup();
  assert.equal((await send({})).status, 400);
  assert.equal((await send({ type: 'RENEWAL', event_timestamp_ms: undefined })).status, 400);
  assert.equal((await send({ type: 'RENEWAL', event_timestamp_ms: 'soon' })).status, 400);
});

test('test purchases grant nothing, except on a project set up for them', async () => {
  const live = setup();
  assert.equal((await (await live.send({ type: 'INITIAL_PURCHASE', environment: 'SANDBOX' })).json()).skipped, 'sandbox');
  assert.deepEqual(live.applied(), []);
  await live.send({ type: 'INITIAL_PURCHASE', environment: 'PRODUCTION' });
  assert.deepEqual(live.applied(), ['active']);

  const testing = setup(true);
  await testing.send({ type: 'INITIAL_PURCHASE', environment: 'SANDBOX' });
  assert.deepEqual(testing.applied(), ['active']);
});

test('a transfer names who lost access and who got it, leaving out anonymous ids', async () => {
  const BOB = '22222222-2222-4222-8222-222222222222';
  const { db, send } = setup();
  db.rpcResults.transfer_subscription = { data: true, error: null };
  const event = { type: 'TRANSFER', app_user_id: undefined, transferred_from: [ALICE, '$RCAnonymousID:1'], transferred_to: [BOB] };
  assert.deepEqual(await (await send(event)).json(), { ok: true, transferred: true });
  assert.deepEqual(db.rpcCalls, [
    { name: 'transfer_subscription', args: { p_from: [ALICE], p_to: [BOB], p_event_at: new Date(NOW).toISOString() } },
  ]);
});
