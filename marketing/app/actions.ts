'use server';

import { createClient } from '@supabase/supabase-js';
import { headers } from 'next/headers';
import { createHash } from 'crypto';
import * as emailValidator from 'email-validator';
import { Resend } from 'resend';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const resendApiKey = process.env.RESEND_API_KEY;

const IP_SALT = process.env.WAITLIST_IP_SALT ?? 'tax-shoebox-default-salt';

export type SignupResult =
  | { ok: true }
  | { ok: false; error: string };

const SEGMENTS = new Set([
  'rideshare',
  'freelance_creative',
  'real_estate',
  'etsy_seller',
  'consulting',
  'other',
]);

export async function joinWaitlist(formData: FormData): Promise<SignupResult> {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const segment = String(formData.get('segment') ?? '').trim();
  const painPoint = String(formData.get('pain') ?? '').trim();

  // 1. Robust Email Validation
  if (!email || !emailValidator.validate(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (segment && !SEGMENTS.has(segment)) {
    return { ok: false, error: 'Invalid segment.' };
  }

  if (!url || !anonKey) {
    return {
      ok: false,
      error:
        'Server is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  // Build a soft-dedupe IP hash
  const h = headers();
  const forwardedFor = h.get('x-forwarded-for');
  const ip = forwardedFor?.split(',')[0]?.trim() ?? h.get('x-real-ip') ?? '';
  const ipHash = ip
    ? createHash('sha256').update(IP_SALT + ip).digest('hex').slice(0, 32)
    : null;
  const userAgent = h.get('user-agent') ?? null;

  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false },
  });

  const { error } = await supabase.from('waitlist_signups').insert({
    email,
    segment: segment || null,
    pain_point: painPoint || null,
    user_agent: userAgent,
    ip_hash: ipHash,
  });

  if (error) {
    // Postgres unique-violation = already on the list
    if (error.code === '23505') {
      // Treat as success — friendlier UX than "you've already signed up"
      return { ok: true };
    }
    console.error('Waitlist insert failed:', error);
    return { ok: false, error: 'Something went wrong. Please try again.' };
  }

  // 2. Send Welcome Email via Resend
  if (resendApiKey) {
    try {
      const resend = new Resend(resendApiKey);
      await resend.emails.send({
        from: 'Tax Shoebox <hello@taxshoebox.com>',
        to: email,
        subject: 'You are on the list',
        html: `
          <div style="font-family: sans-serif; color: #111;">
            <h2>Welcome to Tax Shoebox</h2>
            <p>You're officially on the waitlist! We'll let you know as soon as your spot opens up.</p>
            <p>In the meantime, feel free to reply to this email if you have any questions or feature requests.</p>
            <br/>
            <p>Best,<br/>The Tax Shoebox Team</p>
          </div>
        `,
      });
    } catch (e) {
      console.error('Failed to send welcome email:', e);
      // We still return true because the user successfully joined the DB waitlist
    }
  }

  return { ok: true };
}
