// =========================================================================
// inbound-email
// =========================================================================
// Postmark inbound webhook: an email sent to u-<short id>@inbound.<domain>
// becomes a receipt. The logic and its tests are in handler.ts.
//
// Setup (https://postmarkapp.com/developer/user-guide/inbound/parse-an-email):
//   1. Point the inbound stream's webhook at this function, with the header
//      Authorization: Bearer <POSTMARK_WEBHOOK_AUTH>.
//   2. Point the MX record of inbound.<your-domain> at Postmark.
//   3. supabase secrets set POSTMARK_WEBHOOK_AUTH=<a long random string>
// =========================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { withServerErrors } from '../_shared/cors.ts';
import { createInboundEmailHandler } from './handler.ts';

// Service-role client bypasses RLS: Postmark is not a signed-in user.
const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

Deno.serve(
  withServerErrors(
    'inbound-email',
    createInboundEmailHandler({
      admin,
      webhookAuth: Deno.env.get('POSTMARK_WEBHOOK_AUTH') ?? '',
    }),
  ),
);
