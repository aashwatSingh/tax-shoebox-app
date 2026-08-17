-- =========================================================================
-- 0007 - Push notification token + business profile fields
-- =========================================================================
-- profiles.push_token holds the user's Expo Push Token for server pushes.
-- We don't enforce non-null because not every user grants permission and
-- simulators can't receive a token at all.
--
-- Also adds the remaining business-profile fields used by Schedule C math:
--   - vehicle_purchased_at (for depreciation calculations)
--   - estimated_business_use_percent (vehicle business-use %)
--   - notification_preferences (json blob — small enough to not warrant
--     a dedicated table for v1)
-- =========================================================================

alter table public.profiles
  add column if not exists push_token text,
  add column if not exists vehicle_purchased_at date,
  add column if not exists estimated_business_use_percent numeric(5, 2)
    check (
      estimated_business_use_percent is null
      or (estimated_business_use_percent >= 0 and estimated_business_use_percent <= 100)
    ),
  add column if not exists notification_preferences jsonb not null default '{
    "weekly_receipts": true,
    "unclassified_trips": true,
    "trial_ending": true,
    "remote_pushes": true
  }'::jsonb;

-- Index push_token for the rare server-side push fan-out
create index if not exists profiles_push_token_idx
  on public.profiles (push_token)
  where push_token is not null;
