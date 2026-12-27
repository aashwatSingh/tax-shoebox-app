-- =========================================================================
-- 0012 - Subscription transfers, access that ends on time, category limits
-- =========================================================================
--   1. transfer_subscription(): when a purchase moves to another account
--      (RevenueCat's TRANSFER event), access moves with it.
--   2. subscription_status_view.has_pro also checks the end date, so a lost
--      EXPIRATION webhook can't leave someone with access forever.
--   3. A user's own category text is capped. It is sent to Claude, and paid
--      for by length.
-- =========================================================================

-- -------------------------------------------------------------------------
-- 1. Move a subscription. The event says who lost it and who got it, but not
--    what it was, so that comes from the row we have. Both writes go through
--    apply_subscription_event, so an old event still can't undo a newer one.
--    Returns false if there was nothing to move, as on a repeated delivery.
-- -------------------------------------------------------------------------
create or replace function public.transfer_subscription(
  p_from uuid[],
  p_to uuid[],
  p_event_at timestamptz
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_sub public.subscriptions;
  v_user uuid;
  v_moved boolean := false;
begin
  select s.* into v_sub
    from public.subscriptions s
    where s.user_id = any (p_from)
      and s.status in ('active', 'trialing', 'in_grace')
      and (s.last_event_at is null or s.last_event_at <= p_event_at)
    order by s.current_period_end desc nulls first
    limit 1
    for update;

  -- Joining profiles skips accounts that have been deleted since.
  if v_sub.user_id is not null then
    for v_user in
      select p.id from public.profiles p where p.id = any (p_to) and p.id <> all (p_from)
    loop
      v_moved := public.apply_subscription_event(
        v_user, v_sub.status, v_sub.product_id, v_sub.current_period_end, p_event_at
      ) or v_moved;
    end loop;
  end if;

  -- Even with no row yet: this stops a late retry of the original purchase
  -- from giving access back to the account that no longer owns it.
  for v_user in
    select p.id from public.profiles p where p.id = any (p_from) and p.id <> all (p_to)
  loop
    perform public.apply_subscription_event(v_user, 'expired', null, null, p_event_at);
  end loop;

  return v_moved;
end;
$$;

revoke all on function public.transfer_subscription(uuid[], uuid[], timestamptz)
  from public, anon, authenticated;
grant execute on function public.transfer_subscription(uuid[], uuid[], timestamptz)
  to service_role;

-- -------------------------------------------------------------------------
-- 2. A day of slack, because the RENEWAL webhook can arrive after the old
--    period ends. The app's fallback uses the same rule (subscription.ts).
-- -------------------------------------------------------------------------
create or replace view public.subscription_status_view
  with (security_invoker = true)
as
select
  s.user_id,
  s.status,
  s.product_id,
  s.current_period_end,
  (
    s.status in ('active', 'trialing', 'in_grace')
    and (s.current_period_end is null or s.current_period_end > now() - interval '1 day')
  ) is true as has_pro
from public.subscriptions s;

-- -------------------------------------------------------------------------
-- 3. NOT VALID, like the waitlist cap in 0009: checked on every new write,
--    without letting an old long row make this migration fail.
-- -------------------------------------------------------------------------
alter table public.categories
  add constraint categories_text_length
  check (char_length(name) <= 100 and char_length(description) <= 500) not valid;
