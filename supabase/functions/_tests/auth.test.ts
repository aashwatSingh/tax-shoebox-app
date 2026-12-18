// Run: node --test supabase/functions/_tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  authenticateCaller,
  bearerToken,
  isOwnStoragePath,
  isUuid,
  timingSafeEqual,
} from '../_shared/auth.ts';
import { FakeSupabase, post, SERVICE_KEY } from './fakeSupabase.ts';

test('bearerToken parses only a well-formed Bearer header', () => {
  const req = (h?: string) =>
    new Request('https://fn.test', h ? { headers: { Authorization: h } } : {});
  assert.equal(bearerToken(req('Bearer abc.def')), 'abc.def');
  assert.equal(bearerToken(req('bearer abc')), 'abc');
  assert.equal(bearerToken(req('Basic abc')), null);
  assert.equal(bearerToken(req('Bearer ')), null);
  assert.equal(bearerToken(req('Bearer a b')), null);
  assert.equal(bearerToken(req()), null);
});

test('timingSafeEqual', async () => {
  assert.equal(await timingSafeEqual('abc', 'abc'), true);
  assert.equal(await timingSafeEqual('abc', 'abd'), false);
  assert.equal(await timingSafeEqual('abc', 'abcd'), false);
  assert.equal(await timingSafeEqual('', ''), true);
});

test('authenticateCaller distinguishes service, user, and unknown', async () => {
  const db = new FakeSupabase();
  db.users = { 'user-jwt': 'u1' };
  assert.deepEqual(await authenticateCaller(post({}, SERVICE_KEY), db, SERVICE_KEY), { kind: 'service' });
  assert.deepEqual(await authenticateCaller(post({}, 'user-jwt'), db, SERVICE_KEY), { kind: 'user', userId: 'u1' });
  assert.equal(await authenticateCaller(post({}, 'anon-key'), db, SERVICE_KEY), null);
  assert.equal(await authenticateCaller(post({}), db, SERVICE_KEY), null);
});

test('an empty configured service key never matches', async () => {
  const db = new FakeSupabase();
  assert.equal(await authenticateCaller(post({}, ''), db, ''), null);
});

test('isOwnStoragePath accepts the paths the app and inbound-email actually write', () => {
  const u = '11111111-1111-4111-8111-111111111111';
  const r = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  for (const p of [`${u}/${r}.jpg`, `${u}/${r}_thumb.jpg`, `${u}/${r}.pdf`, `${u}/${r}.heic`, `${u}/${r}.webp`]) {
    assert.equal(isOwnStoragePath(p, u), true, p);
  }
  assert.equal(isOwnStoragePath(`${u}/${r}.jpg`, '22222222-2222-4222-8222-222222222222'), false);
  assert.equal(isOwnStoragePath(null, u), false);
  assert.equal(isOwnStoragePath(`${u}/${r}.jpg`, ''), false);
});

test('isUuid', () => {
  assert.equal(isUuid('11111111-1111-4111-8111-111111111111'), true);
  assert.equal(isUuid('not-a-uuid'), false);
  assert.equal(isUuid(42), false);
});
