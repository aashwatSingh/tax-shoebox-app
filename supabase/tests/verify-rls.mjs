// Row-level security, checked on the finished schema in a real Postgres
// (PGlite, WASM): one signed-in user can't read, change or delete another's
// data, in any table.
//   cd supabase && npm test
import { applyMigrations, checker, createDb } from './harness.mjs';

const ALICE = '11111111-1111-4111-8111-111111111111';
const BOB = '22222222-2222-4222-8222-222222222222';

const db = await createDb();
const t = checker(db);
await applyMigrations(db);
await db.query(`insert into auth.users (id, email) values ($1, 'a@example.com'), ($2, 'b@example.com')`, [ALICE, BOB]);

const unprotected = await db.query(`
  select relname from pg_class
  where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`);
t.equal('row-level security is on for every table', unprotected.rows, []);

// One row of Bob's in every table that holds personal data (his profile is
// created by the sign-up trigger).
await db.exec(`
  insert into receipts (id, user_id, vendor, total_cents) values ('${BOB}', '${BOB}', 'Bob''s Vendor', 4200);
  insert into receipt_line_items (receipt_id, user_id, description) values ('${BOB}', '${BOB}', 'item');
  insert into mileage_trips (user_id, started_at, ended_at, distance_meters) values ('${BOB}', now(), now(), 5000);
  insert into income_entries (user_id, source_name, amount_cents, received_date) values ('${BOB}', 'Client', 100, now());
  insert into subscriptions (user_id, status) values ('${BOB}', 'active');
  insert into email_addresses (user_id, short_id, full_address) values ('${BOB}', 'bob', 'u-bob@example.com');
  insert into ai_usage_daily (user_id, day, kind, count) values ('${BOB}', now(), 'ocr', 1);
  insert into categories (user_id, name, is_system) values ('${BOB}', 'Bob''s category', false);
  insert into vendor_cache (user_id, vendor_normalized, vendor_display) values ('${BOB}', 'bob', 'Bob');
`);

const OWNER_COLUMN = { profiles: 'id' };
const TABLES = [
  'profiles', 'receipts', 'receipt_line_items', 'mileage_trips', 'income_entries', 'subscriptions',
  'email_addresses', 'ai_usage_daily', 'categories', 'vendor_cache',
];
for (const table of TABLES) {
  const bobs = `${OWNER_COLUMN[table] ?? 'user_id'} = '${BOB}'`;
  const count = async (sql) => (await db.query(sql)).rows.length;
  t.equal(`${table}: Bob sees his row`, await t.asUser(BOB, () => count(`select 1 from ${table} where ${bobs}`)), 1);
  t.equal(`${table}: Alice does not`, await t.asUser(ALICE, () => count(`select 1 from ${table} where ${bobs}`)), 0);
  t.equal(
    `${table}: Alice can't change or delete it`,
    await t.asUser(ALICE, async () => {
      const same = OWNER_COLUMN[table] ?? 'user_id';
      const updated = await count(`update ${table} set ${same} = ${same} where ${bobs} returning 1`);
      return updated + (await count(`delete from ${table} where ${bobs} returning 1`));
    }),
    0,
  );
}
await t.asUser(ALICE, () =>
  t.expectError(
    "Alice can't add a receipt to Bob's account",
    'insert into receipts (user_id, total_cents) values ($1, 1)',
    '42501',
    [BOB],
  ),
);

t.finish();
