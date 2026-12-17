// =========================================================================
// categorize-receipt
// =========================================================================
// Decides which Schedule C category a receipt belongs to: user vendor
// override -> global vendor cache -> Claude Haiku. See handler.ts.
//
// Called by process-receipt and inbound-email with the service role key,
// or by a signed-in user for a receipt they own.
//
// All env vars are set via:
//   supabase secrets set ANTHROPIC_API_KEY=... CATEGORIZE_DAILY_LIMIT=...
//
// The logic lives in handler.ts so it can be tested without Deno.
// =========================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { createCategorizeReceiptHandler } from './handler.ts';
import { DEFAULT_CATEGORIZE_DAILY_LIMIT, readLimit } from '../_shared/quota.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

// Service-role client bypasses RLS. The handler verifies the caller and
// checks receipt ownership before using it.
const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(
  createCategorizeReceiptHandler({
    admin,
    serviceRoleKey: SERVICE_ROLE_KEY,
    anthropicApiKey: Deno.env.get('ANTHROPIC_API_KEY') ?? '',
    categorizeDailyLimit: readLimit(
      Deno.env.get('CATEGORIZE_DAILY_LIMIT'),
      DEFAULT_CATEGORIZE_DAILY_LIMIT,
    ),
  }),
);
