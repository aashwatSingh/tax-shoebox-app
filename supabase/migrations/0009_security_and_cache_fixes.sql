-- =========================================================================
-- 0009 - Security and vendor-cache fixes (production-readiness audit)
-- =========================================================================
--   1. receipts.category_error — why categorization didn't happen, so a
--      failed Claude call leaves category_id NULL and can be retried.
--   2. vendor_cache: one global row per vendor. unique (user_id,
--      vendor_normalized) never fires for global rows because NULLs are
--      distinct, so concurrent first-sightings inserted duplicates.
--   3. receipt_line_items: a user may only attach line items to a receipt
--      they own (insert AND update — otherwise an update could move a line
--      item onto someone else's receipt after a legitimate insert).
--   4. waitlist_signups.pain_point capped at 1000 characters.
--   5. Per-user daily counters for paid OCR / Claude calls.
-- =========================================================================

-- -------------------------------------------------------------------------
-- 1. Categorization error, readable by the receipt's owner via receipts RLS.
--    Values: 'categorization_unavailable' | 'daily_limit_reached' | NULL.
-- -------------------------------------------------------------------------
alter table public.receipts
  add column if not exists category_error text;

-- -------------------------------------------------------------------------
-- 2. Global vendor cache uniqueness.
--    Collapse any duplicates first (keep the most-used row, then the
--    oldest) or the unique index can't be built.
-- -------------------------------------------------------------------------
with ranked as (
  select
    id,
    row_number() over (
      partition by vendor_normalized
      order by hit_count desc, created_at asc, id asc
    ) as rn
  from public.vendor_cache
  where user_id is null
)
delete from public.vendor_cache v
using ranked r
where v.id = r.id
  and r.rn > 1;

create unique index if not exists vendor_cache_global_uniq
  on public.vendor_cache (vendor_normalized)
  where user_id is null;

-- -------------------------------------------------------------------------
-- 3. Line items must belong to a receipt the caller owns.
-- -------------------------------------------------------------------------
drop policy if exists "line_items_insert_own" on public.receipt_line_items;
create policy "line_items_insert_own"
  on public.receipt_line_items for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.receipts r
      where r.id = receipt_line_items.receipt_id
        and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "line_items_update_own" on public.receipt_line_items;
create policy "line_items_update_own"
  on public.receipt_line_items for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.receipts r
      where r.id = receipt_line_items.receipt_id
        and r.user_id = (select auth.uid())
    )
  );

-- -------------------------------------------------------------------------
-- 4. Waitlist free-text cap. The anon key can insert directly (policy is
--    `with check (true)`), so the limit has to live in the database.
--    NOT VALID: enforced on every new insert/update, but doesn't scan
--    existing rows — an over-long legacy row can't make this migration
--    fail. Run `validate constraint` later once old rows are cleaned up.
-- -------------------------------------------------------------------------
alter table public.waitlist_signups
  add constraint waitlist_pain_point_length
  check (char_length(pain_point) <= 1000) not valid;

-- -------------------------------------------------------------------------
-- 5. Daily AI usage counters + atomic consume.
--    `day` is the UTC calendar day. Edge Functions call consume_ai_quota()
--    with the service role before every paid Mindee / Claude request.
-- -------------------------------------------------------------------------
create table if not exists public.ai_usage_daily (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('ocr', 'categorize')),
  count int not null default 0 check (count >= 0),
  primary key (user_id, day, kind)
);

alter table public.ai_usage_daily enable row level security;

-- Users may see their own usage (e.g. "12 of 50 scans today").
-- No insert/update/delete policies: only the service role writes.
create policy "ai_usage_select_own"
  on public.ai_usage_daily for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Returns true and counts the call if the user is under p_limit today;
-- returns false (and counts nothing) once the limit is reached. A single
-- INSERT ... ON CONFLICT statement, so concurrent calls can't overshoot.
create or replace function public.consume_ai_quota(
  p_user_id uuid,
  p_kind text,
  p_limit int
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count int;
begin
  if p_limit is null or p_limit <= 0 then
    return false;
  end if;

  insert into public.ai_usage_daily as u (user_id, day, kind, count)
  values (p_user_id, (now() at time zone 'utc')::date, p_kind, 1)
  on conflict (user_id, day, kind)
    do update set count = u.count + 1
    where u.count < p_limit
  returning u.count into v_count;

  return v_count is not null;
end;
$$;

-- p_user_id is caller-supplied, so ordinary users must not be able to call
-- this (they could burn someone else's quota). Service role only.
revoke all on function public.consume_ai_quota(uuid, text, int) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, text, int) to service_role;
