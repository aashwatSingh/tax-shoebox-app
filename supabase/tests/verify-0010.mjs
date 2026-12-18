// Checks migration 0010 (waitlist rate limit) against a real Postgres
// (PGlite). Setup is the same as verify-0009.mjs:
//   npm install --no-save --prefix supabase/tests @electric-sql/pglite@0.3.16
//   node supabase/tests/verify-0010.mjs
import { applyMigrations, checker, createDb } from './harness.mjs';

const db = await createDb();
const t = checker(db);
const { ok, bad, expectError, expectOk } = t;

const applied = await applyMigrations(db);
console.log(`applied ${applied.join(', ')}`);

const insertAs = (role, email, hash) =>
  db.exec(`set role ${role}`).then(() =>
    db.query(`insert into public.waitlist_signups (email, ip_hash) values ($1, $2)`, [email, hash]),
  ).finally(() => db.exec(`reset role`));

console.log('\nRate limit, as the anon role the website uses:');
for (let i = 1; i <= 5; i++) {
  try { await insertAs('anon', `a${i}@test`, 'hash-A'); ok(`sign-up ${i} of 5 from one IP hash accepted`); }
  catch (e) { bad(`sign-up ${i} rejected: ${e.code} ${e.message}`); }
}
try {
  await insertAs('anon', 'a6@test', 'hash-A');
  bad('6th sign-up from the same IP hash was accepted');
} catch (e) {
  e.code === 'TS429' ? ok('6th sign-up in the hour is refused with SQLSTATE TS429') : bad(`wrong error: ${e.code} ${e.message}`);
}
const rows = (await db.query(`select count(*)::int n from public.waitlist_signups where ip_hash='hash-A'`)).rows[0].n;
rows === 5 ? ok('refused sign-up was not stored (still 5 rows)') : bad(`expected 5 rows, got ${rows}`);

try { await insertAs('anon', 'b1@test', 'hash-B'); ok('a different IP hash is unaffected'); }
catch (e) { bad(`different IP hash blocked: ${e.code} ${e.message}`); }

console.log('\nWindow and edge cases:');
await db.exec(`update public.waitlist_signups set created_at = now() - interval '61 minutes' where ip_hash = 'hash-A' and email in ('a1@test','a2@test')`);
try { await insertAs('anon', 'a7@test', 'hash-A'); ok('once old sign-ups age past an hour, the IP can sign up again'); }
catch (e) { bad(`still blocked after window: ${e.code}`); }

try {
  await db.exec(`set role anon`);
  await db.query(`insert into public.waitlist_signups (email, ip_hash) values ('n1@test', null), ('n2@test', null)`);
  ok('rows with no ip_hash (direct anon inserts, no email sent) are not limited');
} catch (e) { bad(`null ip_hash blocked: ${e.code} ${e.message}`); }
finally { await db.exec(`reset role`); }

await expectError('duplicate email still reports unique violation (23505), not a rate-limit error',
  `insert into public.waitlist_signups (email, ip_hash) values ('b1@test', 'hash-C')`, '23505');

console.log('\nPrivileges:');
await db.exec(`set role anon`);
await expectError('anon cannot call the trigger function directly',
  `select public.enforce_waitlist_rate_limit()`, '42501');
await db.exec(`reset role`);
const noRead = await db.exec(`set role anon`).then(() => db.query(`select count(*)::int n from public.waitlist_signups`)).finally(() => db.exec(`reset role`)).catch((e) => e);
(noRead.code === '42501' || noRead.rows?.[0]?.n === 0)
  ? ok('anon cannot read waitlist rows (RLS/privileges unchanged)')
  : bad(`anon read waitlist: ${JSON.stringify(noRead.rows ?? noRead.message)}`);

t.finish();
