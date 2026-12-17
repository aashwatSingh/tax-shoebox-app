// Applies migrations 0001-0009 to PGlite (real Postgres compiled to WASM) on
// top of minimal stubs for Supabase's auth/storage schemas and roles, then
// checks what 0009 is supposed to guarantee. No Docker or Supabase needed.
//
// PGlite is deliberately not a project dependency. From the repo root:
//   npm install --no-save --prefix supabase/tests @electric-sql/pglite@0.3.16
//   node supabase/tests/verify-0009.mjs
// (supabase/tests/.gitignore keeps the installed node_modules out of git.)
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.argv[2] ?? resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const migDir = join(root, 'supabase', 'migrations');
const db = new PGlite();
let failures = 0;
const ok = (msg) => console.log(`  PASS  ${msg}`);
const bad = (msg) => { failures++; console.log(`  FAIL  ${msg}`); };

async function expectError(label, sql, code, params = []) {
  try {
    await db.query(sql, params);
    bad(`${label} — expected error ${code}, statement succeeded`);
  } catch (e) {
    if (e.code === code) ok(`${label} (${code})`);
    else bad(`${label} — expected ${code}, got ${e.code}: ${e.message}`);
  }
}
async function expectOk(label, sql, params = []) {
  try {
    const r = await db.query(sql, params);
    ok(label);
    return r;
  } catch (e) {
    bad(`${label} — ${e.code}: ${e.message}`);
  }
}
async function asUser(uid, fn) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try { return await fn(); } finally { await db.exec(`reset role;`); }
}

// ---- Supabase stubs ------------------------------------------------------
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (
    id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb,
    raw_app_meta_data jsonb default '{}'::jsonb, created_at timestamptz default now()
  );
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select current_user::text $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean,
    file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(),
    bucket_id text, name text, owner uuid);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select string_to_array(name, '/') $$;
  grant usage on schema public, auth, storage to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);

const files = readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();
const before = files.filter((f) => f < '0009');
for (const f of before) {
  try { await db.exec(readFileSync(join(migDir, f), 'utf8')); }
  catch (e) { console.log(`migration ${f} failed: ${e.message}`); process.exit(2); }
}
console.log(`applied ${before.join(', ')}`);

// ---- Seed state that exists before 0009 ----------------------------------
const ALICE = '11111111-1111-4111-8111-111111111111';
const BOB = '22222222-2222-4222-8222-222222222222';
await db.exec(`insert into auth.users (id, email) values ('${ALICE}', 'a@test'), ('${BOB}', 'b@test');`);
for (const uid of [ALICE, BOB]) {
  await db.exec(`insert into public.profiles (id) values ('${uid}') on conflict do nothing;`).catch(() => {});
}
const cat = (await db.query(`select id from public.categories where is_system limit 1`)).rows[0]?.id;
await db.exec(`
  insert into public.receipts (id, user_id) values
    ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '${ALICE}'),
    ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '${BOB}');
`);

console.log('\nBefore 0009 (demonstrating the bug):');
await db.query(`insert into public.vendor_cache (user_id, vendor_normalized, vendor_display, category_id, hit_count)
  values (null, 'starbucks', 'Starbucks', $1, 5), (null, 'starbucks', 'STARBUCKS #4', $1, 9), (null, 'starbucks', 'Starbucks', $1, 1)`, [cat]);
const dupes = (await db.query(`select count(*)::int n from public.vendor_cache where user_id is null and vendor_normalized='starbucks'`)).rows[0].n;
dupes === 3 ? ok(`old unique(user_id, vendor_normalized) allowed ${dupes} global 'starbucks' rows`) : bad(`expected 3 dupes, got ${dupes}`);
await asUser(ALICE, () => expectOk(
  "old policy let Alice attach a line item to Bob's receipt",
  `insert into public.receipt_line_items (receipt_id, user_id, description) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '${ALICE}', 'sneaky')`));
await db.exec(`delete from public.receipt_line_items`);
await db.exec(`insert into public.waitlist_signups (email, pain_point) values ('legacy@test', repeat('y', 5000))`);
ok('seeded a pre-existing 5000-char pain_point (anon key could insert this directly)');

// ---- Apply 0009 -----------------------------------------------------------
console.log('\nApplying 0009:');
try {
  await db.exec(readFileSync(join(migDir, '0009_security_and_cache_fixes.sql'), 'utf8'));
  ok('0009 applies on top of duplicate cache rows and an over-long waitlist row');
} catch (e) { bad(`0009 exec failed: ${e.message}`); process.exit(1); }

console.log('\nvendor_cache:');
const kept = (await db.query(`select hit_count from public.vendor_cache where user_id is null and vendor_normalized='starbucks'`)).rows;
kept.length === 1 && kept[0].hit_count === 9 ? ok('duplicates collapsed to one row, keeping the most-used (hit_count 9)') : bad(`kept ${JSON.stringify(kept)}`);
await expectError('second global row for the same vendor is rejected',
  `insert into public.vendor_cache (user_id, vendor_normalized, vendor_display) values (null, 'starbucks', 'x')`, '23505');
await expectOk('per-user overrides for the same vendor still allowed (Alice and Bob)',
  `insert into public.vendor_cache (user_id, vendor_normalized, vendor_display) values ('${ALICE}', 'starbucks', 'x'), ('${BOB}', 'starbucks', 'x')`);
await expectError('ON CONFLICT (vendor_normalized) cannot target the partial index (why the function uses plain insert)',
  `insert into public.vendor_cache (user_id, vendor_normalized, vendor_display) values (null, 'starbucks', 'x') on conflict (vendor_normalized) do nothing`, '42P10');
await expectOk('ON CONFLICT with the index predicate does work in raw SQL',
  `insert into public.vendor_cache (user_id, vendor_normalized, vendor_display) values (null, 'starbucks', 'x') on conflict (vendor_normalized) where user_id is null do nothing`);

console.log('\nreceipt_line_items RLS:');
await asUser(ALICE, async () => {
  await expectError("Alice cannot insert a line item on Bob's receipt",
    `insert into public.receipt_line_items (receipt_id, user_id, description) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '${ALICE}', 'sneaky')`, '42501');
  await expectOk('Alice can insert a line item on her own receipt',
    `insert into public.receipt_line_items (id, receipt_id, user_id, description) values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '${ALICE}', 'paper')`);
  await expectError("Alice cannot move her line item onto Bob's receipt via UPDATE",
    `update public.receipt_line_items set receipt_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'`, '42501');
  await expectOk('Alice can still edit her own line item',
    `update public.receipt_line_items set description = 'printer paper' where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'`);
});

console.log('\nwaitlist_signups:');
await expectOk('pain_point of 1000 chars accepted', `insert into public.waitlist_signups (email, pain_point) values ('ok@test', repeat('x', 1000))`);
await expectError('pain_point of 1001 chars rejected', `insert into public.waitlist_signups (email, pain_point) values ('long@test', repeat('x', 1001))`, '23514');
await expectOk('null pain_point accepted', `insert into public.waitlist_signups (email) values ('none@test')`);

console.log('\nconsume_ai_quota:');
await db.exec(`set role service_role`);
const q = async (kind, limit) => (await db.query(`select public.consume_ai_quota($1, $2, $3) as ok`, [ALICE, kind, limit])).rows[0].ok;
const seq = [await q('ocr', 2), await q('ocr', 2), await q('ocr', 2)];
JSON.stringify(seq) === '[true,true,false]' ? ok('limit 2 -> allowed, allowed, refused') : bad(`got ${JSON.stringify(seq)}`);
(await q('categorize', 2)) === true ? ok('kinds are counted separately') : bad('categorize shared the ocr counter');
(await q('categorize', 0)) === false ? ok('limit 0 refuses') : bad('limit 0 allowed a call');
const cnt = (await db.query(`select count from public.ai_usage_daily where user_id=$1 and kind='ocr'`, [ALICE])).rows[0].count;
cnt === 2 ? ok('refused call did not increment the counter (still 2)') : bad(`counter is ${cnt}`);
await db.exec(`reset role`);
await asUser(ALICE, async () => {
  await expectError('a signed-in user cannot call consume_ai_quota (could burn others\' quota)',
    `select public.consume_ai_quota('${BOB}', 'ocr', 50)`, '42501');
  const rows = (await db.query(`select user_id from public.ai_usage_daily`)).rows;
  rows.every((r) => r.user_id === ALICE) && rows.length > 0 ? ok('Alice sees only her own usage rows') : bad(`saw ${JSON.stringify(rows)}`);
  await expectError('Alice cannot write her own usage counter',
    `insert into public.ai_usage_daily (user_id, day, kind, count) values ('${ALICE}', current_date + 1, 'ocr', 0)`, '42501');
});
await db.exec(`set role anon`);
await expectError('anon cannot call consume_ai_quota', `select public.consume_ai_quota('${BOB}', 'ocr', 50)`, '42501');
await db.exec(`reset role`);

console.log('\nreceipts.category_error:');
await expectOk('column exists and is writable', `update public.receipts set category_error = 'categorization_unavailable' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'`);

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASSED');
process.exit(failures ? 1 : 0);
