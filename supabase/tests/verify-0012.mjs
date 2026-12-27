// Checks migration 0012 against a real Postgres (PGlite, WASM).
//   cd supabase && npm test
import { applyMigrations, checker, createDb } from './harness.mjs';

const ALICE = '11111111-1111-4111-8111-111111111111';
const BOB = '22222222-2222-4222-8222-222222222222';
const GONE = '33333333-3333-4333-8333-333333333333';

const db = await createDb();
const t = checker(db);
await applyMigrations(db);
await db.query(`insert into auth.users (id, email) values ($1, 'a@example.com'), ($2, 'b@example.com')`, [ALICE, BOB]);

const apply = (user, status, end, at) =>
  db.query('select public.apply_subscription_event($1, $2, $3, $4, $5)', [user, status, 'yearly', end, at]);
const transfer = async (from, to, at) =>
  (await db.query('select public.transfer_subscription($1, $2, $3) as moved', [from, to, at])).rows[0].moved;
const status = async (user) =>
  (await db.query('select status from public.subscriptions where user_id = $1', [user])).rows[0]?.status ?? null;
const both = async () => [await status(ALICE), await status(BOB)];
const reset = () => db.query('delete from public.subscriptions');
const day = (n) => new Date(Date.now() + n * 86_400_000).toISOString();

console.log('\nTransfers');
const end = day(300);
await apply(ALICE, 'active', end, day(-10));
t.equal('access moves to the new account', await transfer([ALICE], [BOB], day(-5)), true);
t.equal('...and leaves the old one', await both(), ['expired', 'active']);
const bob = (await db.query('select product_id, current_period_end from public.subscriptions where user_id = $1', [BOB])).rows[0];
t.equal('with the same product and end date', [bob.product_id, bob.current_period_end.toISOString()], ['yearly', end]);
t.equal('a repeated delivery moves nothing', await transfer([ALICE], [BOB], day(-5)), false);
t.equal('...and changes nothing', await both(), ['expired', 'active']);

await reset();
await apply(ALICE, 'active', day(300), day(-1));
t.equal('a transfer older than the current purchase is ignored', await transfer([ALICE], [BOB], day(-5)), false);
t.equal('...so nobody loses access', await both(), ['active', null]);

await reset();
await transfer([ALICE], [BOB], day(-5));
await apply(ALICE, 'active', day(300), day(-10));
t.equal('a purchase retried after its transfer gives the old account nothing', await status(ALICE), 'expired');

await reset();
await apply(ALICE, 'active', day(300), day(-10));
await t.expectOk('a deleted account on the receiving side is skipped', 'select public.transfer_subscription($1, $2, $3)', [[ALICE], [GONE], day(-5)]);
t.equal('...and the old one still loses access', await status(ALICE), 'expired');
await t.asUser(BOB, () =>
  t.expectError('a user cannot move a subscription to themselves', 'select public.transfer_subscription($1, $2, now())', '42501', [[ALICE], [BOB]]),
);

console.log('\nAccess ends on time');
const hasPro = async (state, end) => {
  await reset();
  await apply(ALICE, state, end, day(-400));
  return t.asUser(ALICE, async () => (await db.query('select has_pro from public.subscription_status_view')).rows[0].has_pro);
};
t.equal('active before the end date', await hasPro('active', day(10)), true);
t.equal('active a few hours after it, while the renewal arrives', await hasPro('active', day(-0.2)), true);
t.equal('not 90 days after it', await hasPro('active', day(-90)), false);
t.equal('no end date (lifetime)', await hasPro('active', null), true);
t.equal('expired', await hasPro('expired', day(10)), false);

console.log('\nCategory text');
const add = 'insert into public.categories (user_id, name, description) values ($1, $2, $3)';
await t.asUser(ALICE, async () => {
  await t.expectOk('a normal category', add, [ALICE, 'Podcast gear', 'Microphones and stands']);
  await t.expectOk('no description', add, [ALICE, 'Podcast gear', null]);
  await t.expectError('a huge description', add, '23514', [ALICE, 'x', 'y'.repeat(501)]);
  await t.expectError('a huge name', add, '23514', [ALICE, 'x'.repeat(101), null]);
});

t.finish();
