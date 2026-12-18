// Waitlist sign-up logic, kept free of Next.js imports so it can be tested
// with `node --test` (see waitlist.test.ts). app/actions.ts wires it to the
// request headers, Supabase, and Resend.
//
// Failure policy: anything misconfigured (no Supabase env, no IP salt) fails
// closed with a generic message. Details go to the server log only, never
// to the visitor.

import { createHash } from 'node:crypto';
import * as emailValidator from 'email-validator';

export type SignupResult = { ok: true } | { ok: false; error: string };

export const PAIN_POINT_MAX = 1000;
const USER_AGENT_MAX = 512;

export const GENERIC_ERROR = 'Something went wrong. Please try again.';
export const RATE_LIMITED_ERROR =
  'Too many sign-ups from your network just now. Please try again in an hour.';
export const PAIN_TOO_LONG_ERROR = `Please keep that under ${PAIN_POINT_MAX.toLocaleString('en-US')} characters.`;

/** SQLSTATE raised by the waitlist_rate_limit trigger (migration 0010). */
export const RATE_LIMIT_SQLSTATE = 'TS429';

const SEGMENTS = new Set([
  'rideshare',
  'freelance_creative',
  'real_estate',
  'etsy_seller',
  'consulting',
  'other',
]);

export type WaitlistInput = {
  email: string;
  segment: string;
  pain: string;
  /** Client IP from the trusted proxy header; '' if unknown. */
  ip: string;
  userAgent: string | null;
};

export type WaitlistRow = {
  email: string;
  segment: string | null;
  pain_point: string | null;
  user_agent: string | null;
  ip_hash: string;
};

type DbError = { code?: string; message?: string } | null;

export type WaitlistDeps = {
  ipSalt: string | undefined;
  /** null when Supabase isn't configured. */
  insert: ((row: WaitlistRow) => Promise<{ error: DbError }>) | null;
  /** null when no email provider is configured; sign-up still succeeds. */
  sendWelcome: ((email: string) => Promise<void>) | null;
  logError?: (message: string, detail?: unknown) => void;
};

export function hashIp(ip: string, salt: string): string {
  // Requests without a client IP share one bucket, so they're rate limited
  // together rather than not at all.
  return createHash('sha256').update(salt + (ip || 'unknown')).digest('hex').slice(0, 32);
}

export async function submitWaitlist(
  input: WaitlistInput,
  deps: WaitlistDeps,
): Promise<SignupResult> {
  const logError =
    deps.logError ??
    ((m: string, d?: unknown) => (d === undefined ? console.error(m) : console.error(m, d)));

  const email = input.email.trim().toLowerCase();
  const segment = input.segment.trim();
  const pain = input.pain.trim();

  if (!email || !emailValidator.validate(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (segment && !SEGMENTS.has(segment)) {
    return { ok: false, error: 'Invalid segment.' };
  }
  if (pain.length > PAIN_POINT_MAX) {
    return { ok: false, error: PAIN_TOO_LONG_ERROR };
  }

  // Fail closed: without a secret salt the IP hash is reversible by anyone
  // who reads the source, and without Supabase there's nowhere to write.
  if (!deps.ipSalt) {
    logError('[waitlist] WAITLIST_IP_SALT is not set; refusing sign-ups');
    return { ok: false, error: GENERIC_ERROR };
  }
  if (!deps.insert) {
    logError('[waitlist] Supabase is not configured; refusing sign-ups');
    return { ok: false, error: GENERIC_ERROR };
  }

  const { error } = await deps.insert({
    email,
    segment: segment || null,
    pain_point: pain || null,
    user_agent: input.userAgent ? input.userAgent.slice(0, USER_AGENT_MAX) : null,
    ip_hash: hashIp(input.ip, deps.ipSalt),
  });

  if (error) {
    // Postgres unique-violation = already on the list. Treat as success —
    // friendlier, and doesn't reveal who has signed up. No second email.
    if (error.code === '23505') return { ok: true };
    if (error.code === RATE_LIMIT_SQLSTATE) return { ok: false, error: RATE_LIMITED_ERROR };
    logError('[waitlist] insert failed', error);
    return { ok: false, error: GENERIC_ERROR };
  }

  if (deps.sendWelcome) {
    try {
      await deps.sendWelcome(email);
    } catch (e) {
      // They're on the list either way; the email is a courtesy.
      logError('[waitlist] welcome email failed', e);
    }
  }

  return { ok: true };
}
