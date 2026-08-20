# Tax Shoebox Web — Status

**Phase: Design doc written, awaiting your approval. No components or routes
built yet.**

## Done
- Read the existing Next.js marketing site, all 8 Supabase migrations, all
  4 Edge Functions, and the shelved iOS app's Schedule C / export logic.
- Wrote `docs/DESIGN.md`: tokens (OKLCH, contrast-verified with a real
  script, not eyeballed), type scale, motion spec, component inventory,
  full route map with per-route backend mapping, and a backend-fit audit
  (what carries over as-is, what's dead weight, what needs a migration).

## In flight
- Nothing — stopped for approval per the brief's process (§2).

## Blocked on you
- Approve or redirect `docs/DESIGN.md` before any component/route work
  starts.
- Three open product calls in `DESIGN.md` §8: billing scope for
  `/pricing`, whether vehicle/mileage deduction is in scope at all, and
  whether `/pricing` ships now framed as "free during beta" or waits.

## Next three actions (once approved)
1. Add `stripe_customer_id`/`stripe_subscription_id` columns to
   `subscriptions` — additive only, deferred to whenever billing actually
   turns on (not blocking).
2. Build tokens + primitives in `src/design/`, verify every state in a
   dev-only `/kitchen-sink` route before any real route work.
3. `/app/capture` first (route order in `DESIGN.md` §6) — it's the
   highest-risk piece per the brief's own framing (§1: "if capture is
   awkward, nothing else matters").
