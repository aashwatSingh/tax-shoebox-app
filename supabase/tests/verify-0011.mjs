// Checks migration 0011 against a real Postgres (PGlite, WASM): shows the bug
// it fixes on 0001-0010, applies it, then checks its guarantees.
//   cd supabase && npm test
import { applyMigration, applyMigrations, checker, createDb } from './harness.mjs';

const ALICE = '11111111-1111-4111-8111-111111111111';
const BOB = '22222222-2222-4222-8222-222222222222';

const db = await createDb();
const t = checker(db);
await applyMigrations(db, { stopBefore: '0011' });
await db.query(`insert into auth.users (id, email) values ($1, 'a@example.com'), ($2, 'b@example.com')`, [ALICE, BOB]);

console.log('\nForwarding addresses');
await t.asUser(ALICE, () =>
  t.expectError('before 0011, asking for an address fails', 'select * from public.ensure_email_address()', '42883'),
);
await applyMigration(db, '0011_webhook_reliability.sql');

const address = async (user) =>
  t.asUser(user, async () => (await db.query('select * from public.ensure_email_address()')).rows);
const [first] = await address(ALICE);
t.equal('an address is created', /^u-[a-hj-km-np-z2-9]{10}@inbound\.taxshoebox\.com$/.test(first?.full_address), true);
t.equal('asking again returns the same one', await address(ALICE), [first]);
t.equal('another user gets a different one', (await address(BOB))[0].short_id !== first.short_id, true);
await db.query('update public.email_addresses set is_active = false where user_id = $1', [ALICE]);
t.equal('a switched-off address is replaced', (await address(ALICE))[0].short_id !== first.short_id, true);
await t.asUser('', () =>
  t.expectError('signed out, there is no address', 'select * from public.ensure_email_address()', '28000'),
);

console.log('\nOne receipt per email');
const insertReceipt = 'insert into public.receipts (user_id, inbound_message_id) values ($1, $2)';
await t.expectOk('first delivery', insertReceipt, [ALICE, 'msg-1']);
await t.expectError('second delivery of the same email', insertReceipt, '23505', [ALICE, 'msg-1']);
await t.expectOk('the same message id for another user', insertReceipt, [BOB, 'msg-1']);
await t.expectOk('camera receipts have no message id', insertReceipt, [ALICE, null]);
await t.expectOk('...and any number of them', insertReceipt, [ALICE, null]);

console.log('\nNewest billing event wins');
const apply = async (status, product, end, at) =>
  (await db.query('select public.apply_subscription_event($1, $2, $3, $4, $5) as applied', [ALICE, status, product, end, at]))
    .rows[0].applied;
const status = async () =>
  (await db.query('select status, product_id from public.subscriptions where user_id = $1', [ALICE])).rows[0];
t.equal('a purchase is applied', await apply('active', 'yearly', '2027-12-01', '2026-12-01T10:00:00Z'), true);
t.equal('an expiration is applied', await apply('expired', null, null, '2026-12-02T10:00:00Z'), true);
t.equal('a late retry of the purchase is refused', await apply('active', 'yearly', '2027-12-01', '2026-12-01T10:00:00Z'), false);
t.equal('so access stays expired, product kept', await status(), { status: 'expired', product_id: 'yearly' });
t.equal('a repeat of the newest event is harmless', await apply('expired', null, null, '2026-12-02T10:00:00Z'), true);
await t.asUser(ALICE, () =>
  t.expectError(
    'a user cannot grant themselves a subscription',
    `select public.apply_subscription_event('${ALICE}', 'active', 'yearly', null, now())`,
    '42501',
  ),
);

t.finish();
