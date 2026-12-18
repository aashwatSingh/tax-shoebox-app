// Run: npm test   (node --test, no extra dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GENERIC_ERROR,
  hashIp,
  PAIN_POINT_MAX,
  PAIN_TOO_LONG_ERROR,
  RATE_LIMIT_SQLSTATE,
  RATE_LIMITED_ERROR,
  submitWaitlist,
  type WaitlistDeps,
  type WaitlistRow,
} from './waitlist.ts';

function harness(overrides: Partial<WaitlistDeps> = {}) {
  const rows: WaitlistRow[] = [];
  const sent: string[] = [];
  const logs: string[] = [];
  const deps: WaitlistDeps = {
    ipSalt: 'test-salt',
    insert: async (row) => {
      rows.push(row);
      return { error: null };
    },
    sendWelcome: async (email) => {
      sent.push(email);
    },
    logError: (m, d) => logs.push(`${m} ${d ? JSON.stringify(d) : ''}`),
    ...overrides,
  };
  return { deps, rows, sent, logs };
}

const input = (over: Partial<Parameters<typeof submitWaitlist>[0]> = {}) => ({
  email: ' Person@Example.com ',
  segment: 'rideshare',
  pain: '',
  ip: '203.0.113.7',
  userAgent: 'test-agent',
  ...over,
});

test('valid sign-up is stored normalized with a salted IP hash, and welcomed', async () => {
  const h = harness();
  assert.deepEqual(await submitWaitlist(input(), h.deps), { ok: true });
  assert.equal(h.rows[0].email, 'person@example.com');
  assert.equal(h.rows[0].ip_hash, hashIp('203.0.113.7', 'test-salt'));
  assert.notEqual(h.rows[0].ip_hash, hashIp('203.0.113.7', 'other-salt'), 'salt changes the hash');
  assert.ok(!JSON.stringify(h.rows[0]).includes('203.0.113.7'), 'raw IP is never stored');
  assert.deepEqual(h.sent, ['person@example.com']);
});

test('missing WAITLIST_IP_SALT fails closed with a generic message', async () => {
  const h = harness({ ipSalt: undefined });
  const res = await submitWaitlist(input(), h.deps);
  assert.deepEqual(res, { ok: false, error: GENERIC_ERROR });
  assert.equal(h.rows.length, 0);
  assert.equal(h.sent.length, 0);
  assert.match(h.logs.join(), /WAITLIST_IP_SALT/, 'the operator sees why in the log');
  assert.ok(!GENERIC_ERROR.includes('WAITLIST'), 'the visitor does not');
});

test('missing Supabase config fails closed with a generic message', async () => {
  const h = harness({ insert: null });
  const res = await submitWaitlist(input(), h.deps);
  assert.deepEqual(res, { ok: false, error: GENERIC_ERROR });
  assert.ok(!JSON.stringify(res).includes('NEXT_PUBLIC'), 'no env var names leak to visitors');
});

test('pain_point is capped at 1,000 characters in code', async () => {
  const h = harness();
  assert.deepEqual(await submitWaitlist(input({ pain: 'x'.repeat(PAIN_POINT_MAX) }), h.deps), { ok: true });
  const res = await submitWaitlist(input({ email: 'b@example.com', pain: 'x'.repeat(PAIN_POINT_MAX + 1) }), h.deps);
  assert.deepEqual(res, { ok: false, error: PAIN_TOO_LONG_ERROR });
  assert.equal(h.rows.length, 1);
});

test('rate-limit error from the database becomes a friendly message, no email', async () => {
  const h = harness({ insert: async () => ({ error: { code: RATE_LIMIT_SQLSTATE, message: 'waitlist rate limit exceeded' } }) });
  assert.deepEqual(await submitWaitlist(input(), h.deps), { ok: false, error: RATE_LIMITED_ERROR });
  assert.equal(h.sent.length, 0);
});

test('already on the list counts as success and sends no second email', async () => {
  const h = harness({ insert: async () => ({ error: { code: '23505', message: 'duplicate' } }) });
  assert.deepEqual(await submitWaitlist(input(), h.deps), { ok: true });
  assert.equal(h.sent.length, 0);
});

test('other database errors are logged, visitor gets a generic message', async () => {
  const h = harness({ insert: async () => ({ error: { code: '42P01', message: 'relation secret_internal_name does not exist' } }) });
  const res = await submitWaitlist(input(), h.deps);
  assert.deepEqual(res, { ok: false, error: GENERIC_ERROR });
  assert.match(h.logs.join(), /secret_internal_name/);
});

test('a failing welcome email does not fail the sign-up', async () => {
  const h = harness({ sendWelcome: async () => { throw new Error('Resend: validation_error'); } });
  assert.deepEqual(await submitWaitlist(input(), h.deps), { ok: true });
  assert.match(h.logs.join(), /welcome email failed/);
});

test('invalid email and unknown segment are rejected before any write', async () => {
  const h = harness();
  assert.equal((await submitWaitlist(input({ email: 'not-an-email' }), h.deps)).ok, false);
  assert.equal((await submitWaitlist(input({ segment: 'hacker' }), h.deps)).ok, false);
  assert.equal(h.rows.length, 0);
});

test('requests with no client IP share one rate-limit bucket', () => {
  assert.equal(hashIp('', 's'), hashIp('', 's'));
  assert.notEqual(hashIp('', 's'), hashIp('198.51.100.1', 's'));
});
