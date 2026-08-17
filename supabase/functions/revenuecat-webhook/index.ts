// =========================================================================
// revenuecat-webhook
// =========================================================================
// Receives subscription lifecycle events from RevenueCat and upserts the
// `subscriptions` table so our app reads consistent state from one place.
//
// Events we care about:
//   INITIAL_PURCHASE / RENEWAL / PRODUCT_CHANGE  -> active
//   SUBSCRIPTION_PAUSED / EXPIRATION             -> expired
//   CANCELLATION (event_timestamp_ms in future)  -> still active until expiry
//   BILLING_ISSUE                                -> in_grace
//
// Configuration:
//   1. In RevenueCat dashboard → Project → Integrations → Webhooks, add:
//      URL: https://<your-supabase-ref>.functions.supabase.co/revenuecat-webhook
//      Authorization header: Bearer <REVENUECAT_WEBHOOK_AUTH>
//   2. supabase secrets set REVENUECAT_WEBHOOK_AUTH=<a long random string>
//
// We verify the bearer token rather than RevenueCat's signature (their
// signature scheme requires their public key infrastructure; bearer is
// what the dashboard supports out of the box).
// =========================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
import { handleCors, errorResponse, jsonResponse } from '../_shared/cors.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const WEBHOOK_AUTH = Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? '';

type RCEvent = {
  type: string;
  app_user_id: string;
  product_id?: string;
  expiration_at_ms?: number;
  event_timestamp_ms?: number;
  period_type?: 'TRIAL' | 'NORMAL' | 'INTRO';
};

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  if (req.method !== 'POST') {
    return errorResponse('Method not allowed', 405);
  }

  // Verify bearer token from RevenueCat
  const auth = req.headers.get('authorization') ?? '';
  if (!WEBHOOK_AUTH || auth !== `Bearer ${WEBHOOK_AUTH}`) {
    return errorResponse('Unauthorized', 401);
  }

  let payload: { event?: RCEvent };
  try {
    payload = await req.json();
  } catch {
    return errorResponse('Invalid JSON', 400);
  }

  const event = payload.event;
  if (!event?.app_user_id || !event?.type) {
    return errorResponse('Malformed event payload', 400);
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

  const status = mapEventToStatus(event);
  const expiresAt = event.expiration_at_ms
    ? new Date(event.expiration_at_ms).toISOString()
    : null;

  // app_user_id should match our auth.users.id (we set this in
  // initSubscriptions on the client). If a user signs in on a new device
  // before the first purchase, RevenueCat may use an anonymous ID — we
  // skip those silently rather than create orphan rows.
  const userId = event.app_user_id;
  if (!isUUID(userId)) {
    console.info(`Skipping non-UUID app_user_id: ${userId}`);
    return jsonResponse({ ok: true, skipped: 'non_uuid_user' });
  }

  const { error } = await admin.from('subscriptions').upsert(
    {
      user_id: userId,
      rc_app_user_id: userId,
      product_id: event.product_id ?? null,
      status,
      current_period_end: expiresAt,
    },
    { onConflict: 'user_id' },
  );

  if (error) {
    console.error('subscription upsert failed:', error);
    return errorResponse('Database error', 500, error.message);
  }

  return jsonResponse({ ok: true, status, user_id: userId });
});

function mapEventToStatus(event: RCEvent): string {
  switch (event.type) {
    case 'INITIAL_PURCHASE':
    case 'RENEWAL':
    case 'PRODUCT_CHANGE':
    case 'UNCANCELLATION':
      return event.period_type === 'TRIAL' ? 'trialing' : 'active';

    case 'CANCELLATION':
      // User cancelled but still has access until expiration
      return 'active';

    case 'BILLING_ISSUE':
      return 'in_grace';

    case 'EXPIRATION':
    case 'SUBSCRIPTION_PAUSED':
      return 'expired';

    default:
      // TRANSFER, SUBSCRIPTION_EXTENDED, etc. — leave at active to be safe
      return 'active';
  }
}

function isUUID(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    s,
  );
}
