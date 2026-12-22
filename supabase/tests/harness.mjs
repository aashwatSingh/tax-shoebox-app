// Shared setup for the PGlite migration checks (verify-*.mjs): a real
// Postgres (WASM) with minimal stand-ins for the parts of Supabase the
// migrations reference — the anon/authenticated/service_role roles, the
// auth schema with auth.uid() read from request.jwt.claim.sub, and the
// storage schema, pgcrypto in its own schema — plus small assertion helpers.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const migDir = join(repoRoot, 'supabase', 'migrations');

export async function createDb() {
  const db = new PGlite({ extensions: { pgcrypto } });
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
    -- Supabase keeps extensions out of public; 0011 fixes a function that forgot.
    create schema extensions;
    create extension pgcrypto schema extensions;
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
  return db;
}

/** Apply every migration whose filename sorts before `stopBefore` (all if omitted). */
export async function applyMigrations(db, { stopBefore } = {}) {
  const files = readdirSync(migDir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .filter((f) => !stopBefore || f < stopBefore);
  for (const f of files) {
    try {
      await db.exec(readFileSync(join(migDir, f), 'utf8'));
    } catch (e) {
      throw new Error(`migration ${f} failed: ${e.message}`);
    }
  }
  return files;
}

export async function applyMigration(db, file) {
  await db.exec(readFileSync(join(migDir, file), 'utf8'));
}

export function checker(db) {
  let failures = 0;
  const ok = (msg) => console.log(`  PASS  ${msg}`);
  const bad = (msg) => {
    failures++;
    console.log(`  FAIL  ${msg}`);
  };
  return {
    ok,
    bad,
    get failures() {
      return failures;
    },
    async expectError(label, sql, code, params = []) {
      try {
        await db.query(sql, params);
        bad(`${label} — expected error ${code}, statement succeeded`);
      } catch (e) {
        if (e.code === code) ok(`${label} (${code})`);
        else bad(`${label} — expected ${code}, got ${e.code}: ${e.message}`);
      }
    },
    async expectOk(label, sql, params = []) {
      try {
        const r = await db.query(sql, params);
        ok(label);
        return r;
      } catch (e) {
        bad(`${label} — ${e.code}: ${e.message}`);
      }
    },
    equal(label, actual, expected) {
      if (JSON.stringify(actual) === JSON.stringify(expected)) ok(label);
      else bad(`${label} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    },
    async asUser(uid, fn) {
      await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
      try {
        return await fn();
      } finally {
        await db.exec(`reset role;`);
      }
    },
    finish() {
      console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASSED');
      process.exit(failures ? 1 : 0);
    },
  };
}
