// =========================================================================
// revenuecat-webhook
// =========================================================================
// Receives subscription events from RevenueCat. The logic and its tests are
// in handler.ts.
//
// Setup:
//   1. RevenueCat dashboard -> Integrations -> Webhooks: point it at this
//      function, with the header Authorization: Bearer <REVENUECAT_WEBHOOK_AUTH>.
//   2. supabase secrets set REVENUECAT_WEBHOOK_AUTH=<a long random string>
//   3. On a test project only: supabase secrets set REVENUECAT_ALLOW_SANDBOX=true
// =========================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { withServerErrors } from '../_shared/cors.ts';
import { createRevenueCatHandler } from './handler.ts';

// Service-role client bypasses RLS: RevenueCat is not a signed-in user.
const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

Deno.serve(
  withServerErrors(
    'revenuecat-webhook',
    createRevenueCatHandler({
      admin,
      webhookAuth: Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? '',
      allowSandbox: Deno.env.get('REVENUECAT_ALLOW_SANDBOX') === 'true',
    }),
  ),
);
