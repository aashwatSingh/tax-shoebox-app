'use server';

import { createClient } from '@supabase/supabase-js';
import { headers } from 'next/headers';
import { Resend } from 'resend';
import { submitWaitlist, type SignupResult } from '@/src/lib/waitlist';

export type { SignupResult };

export async function joinWaitlist(formData: FormData): Promise<SignupResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const resendApiKey = process.env.RESEND_API_KEY;

  // On Vercel, x-forwarded-for is set by the platform (client values are
  // overwritten), so its first entry is the real client IP.
  const h = await headers();
  const ip =
    h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip')?.trim() || '';

  const supabase =
    url && anonKey ? createClient(url, anonKey, { auth: { persistSession: false } }) : null;

  return submitWaitlist(
    {
      email: String(formData.get('email') ?? ''),
      segment: String(formData.get('segment') ?? ''),
      pain: String(formData.get('pain') ?? ''),
      ip,
      userAgent: h.get('user-agent'),
    },
    {
      ipSalt: process.env.WAITLIST_IP_SALT,
      insert: supabase
        ? async (row) => {
            const { error } = await supabase.from('waitlist_signups').insert(row);
            return { error };
          }
        : null,
      sendWelcome: resendApiKey
        ? async (email) => {
            const resend = new Resend(resendApiKey);
            // Resend reports failures in the result rather than throwing.
            const { error } = await resend.emails.send({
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
            if (error) throw new Error(`Resend: ${error.name}: ${error.message}`);
          }
        : null,
    },
  );
}
