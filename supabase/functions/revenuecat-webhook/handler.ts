// =========================================================================
// revenuecat-webhook — request handler
// =========================================================================
// Keeps the `subscriptions` table in step with RevenueCat. Only events that
// change access write to it. Anything else, including types RevenueCat adds
// later, is acknowledged and ignored: guessing "active" for an unknown event
// would hand out free subscriptions.
//
// Event meanings:
// https://www.revenuecat.com/docs/integrations/webhooks/event-types-and-fields
//
// Kept free of Deno globals and remote imports so it can be unit-tested;
// index.ts wires it to Deno.serve with a real Supabase client.
// =========================================================================

import { bearerToken, isUuid, timingSafeEqual } from '../_shared/auth.ts';
import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts';

export type RevenueCatDeps = {
  // deno-lint-ignore no-explicit-any
  admin: any;
  webhookAuth: string;
  /** Test purchases are free, so they only count on a test project. */
  allowSandbox?: boolean;
  now?: () => number;
};

type RevenueCatEvent = {
  type?: string;
  app_user_id?: string;
  product_id?: string;
  period_type?: string;
  event_timestamp_ms?: number;
  expiration_at_ms?: number | null;
  grace_period_expiration_at_ms?: number | null;
  environment?: string;
  /** Set on some TRANSFER events, which may leave `environment` out. */
  purchase_environment?: string;
  transferred_from?: string[];
  transferred_to?: string[];
};

type Status = 'trialing' | 'active' | 'in_grace' | 'expired';

const FOREIGN_KEY_VIOLATION = '23503';

export function createRevenueCatHandler(deps: RevenueCatDeps) {
  const now = deps.now ?? Date.now;

  return async function handle(req: Request): Promise<Response> {
    const cors = handleCors(req);
    if (cors) return cors;
    if (req.method !== 'POST') return errorResponse('Method not allowed', 405);

    const token = bearerToken(req);
    if (!token || !deps.webhookAuth || !(await timingSafeEqual(token, deps.webhookAuth))) {
      return errorResponse('Unauthorized', 401);
    }

    let event: RevenueCatEvent | undefined;
    try {
      event = (await req.json())?.event;
    } catch {
      return errorResponse('Invalid JSON', 400);
    }
    const eventAt = new Date(Number(event?.event_timestamp_ms) || NaN);
    if (!event?.type || Number.isNaN(eventAt.getTime())) {
      return errorResponse('Malformed event payload', 400);
    }

    if (!deps.allowSandbox && [event.environment, event.purchase_environment].includes('SANDBOX')) {
      return jsonResponse({ ok: true, skipped: 'sandbox' });
    }

    if (event.type === 'TRANSFER') {
      const from = (event.transferred_from ?? []).filter(isUuid);
      const to = (event.transferred_to ?? []).filter(isUuid);
      if (from.length === 0) return jsonResponse({ ok: true, skipped: 'no_access_change' });
      const { data: moved, error } = await deps.admin.rpc('transfer_subscription', {
        p_from: from,
        p_to: to,
        p_event_at: eventAt.toISOString(),
      });
      if (error) throw new Error(`transfer_subscription failed: ${error.message}`);
      return jsonResponse({ ok: true, transferred: moved === true });
    }

    const status = statusAfter(event, now());
    if (!status) return jsonResponse({ ok: true, skipped: 'no_access_change' });

    // The app logs in to RevenueCat with our user id. A purchase made before
    // sign-in has an anonymous id, and belongs to nobody we know yet.
    if (!isUuid(event.app_user_id)) return jsonResponse({ ok: true, skipped: 'anonymous_user' });

    const periodEnd = (status === 'in_grace' && event.grace_period_expiration_at_ms) || event.expiration_at_ms;
    const { data: applied, error } = await deps.admin.rpc('apply_subscription_event', {
      p_user_id: event.app_user_id,
      p_status: status,
      p_product_id: event.product_id ?? null,
      p_period_end: periodEnd ? new Date(periodEnd).toISOString() : null,
      p_event_at: eventAt.toISOString(),
    });

    // The account was deleted. Retrying can't help, so don't ask for a retry.
    if (error?.code === FOREIGN_KEY_VIOLATION) return jsonResponse({ ok: true, skipped: 'deleted_user' });
    if (error) throw new Error(`apply_subscription_event failed: ${error.message}`);
    return jsonResponse(applied ? { ok: true, status } : { ok: true, skipped: 'older_than_current' });
  };
}

/** The subscription's status after this event, or null if access doesn't change. */
function statusAfter(event: RevenueCatEvent, now: number): Status | null {
  const paid: Status = event.period_type === 'TRIAL' ? 'trialing' : 'active';
  switch (event.type) {
    case 'INITIAL_PURCHASE':
    case 'RENEWAL':
    case 'UNCANCELLATION':
    case 'SUBSCRIPTION_EXTENDED':
    case 'REFUND_REVERSED':
    case 'TEMPORARY_ENTITLEMENT_GRANT':
      return paid;

    // Cancelling only stops the next renewal. A refund ends the period now.
    case 'CANCELLATION':
      return (event.expiration_at_ms ?? 0) > now ? paid : 'expired';

    case 'BILLING_ISSUE':
      return 'in_grace';

    case 'EXPIRATION':
      return 'expired';

    // SUBSCRIPTION_PAUSED and PRODUCT_CHANGE describe the future: access
    // changes with the EXPIRATION or RENEWAL that follows.
    default:
      return null;
  }
}
