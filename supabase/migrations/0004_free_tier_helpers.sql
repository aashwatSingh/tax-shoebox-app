-- =========================================================================
-- 0004 - Free tier gating helpers
-- =========================================================================
-- Provides a fast count of receipts uploaded in the current month, used by
-- the client to decide when to show the paywall on the free tier.
-- =========================================================================

create or replace function public.count_receipts_this_month()
returns int
language sql
security invoker
stable
as $$
  select count(*)::int
  from public.receipts
  where user_id = auth.uid()
    and created_at >= date_trunc('month', now());
$$;

grant execute on function public.count_receipts_this_month() to authenticated;

-- Also: a bumped vendor cache stat counter for analytics later
create or replace view public.subscription_status_view
  with (security_invoker = true)
as
select
  s.user_id,
  s.status,
  s.product_id,
  s.current_period_end,
  case
    when s.status in ('active', 'trialing', 'in_grace') then true
    else false
  end as has_pro
from public.subscriptions s;
