-- =========================================================================
-- 0003 - Vendor cache + receipt line items + small receipts schema additions
-- =========================================================================
-- The vendor cache is what makes categorization cheap: instead of calling
-- Claude on every receipt, we check this table first. If we have seen
-- "Starbucks Store #4827" before for any user, we already know it's "Meals"
-- (or for THIS user specifically, maybe Office Expense — user-level
-- corrections override system-level cache).
-- =========================================================================

-- -------------------------------------------------------------------------
-- vendor_cache : (vendor_normalized) -> category guess
-- -------------------------------------------------------------------------
-- Two scopes:
--   * user_id IS NULL       : global cache populated by Claude on first sight
--   * user_id = <uuid>      : user override; takes precedence over global
-- -------------------------------------------------------------------------
create table public.vendor_cache (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  vendor_normalized text not null,
  vendor_display text not null,
  category_id uuid references public.categories (id) on delete set null,
  confidence numeric(3, 2) check (confidence between 0 and 1),
  source text check (source in ('claude', 'user', 'seed')) not null default 'claude',
  hit_count int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, vendor_normalized)
);

create index vendor_cache_lookup_idx
  on public.vendor_cache (vendor_normalized, user_id);

alter table public.vendor_cache enable row level security;

-- Users can read both their own overrides and the global cache.
create policy "vendor_cache_select"
  on public.vendor_cache for select
  using (user_id is null or user_id = auth.uid());

-- Users can only INSERT their own overrides via the API.
-- The Edge Function uses the service role to write global rows.
create policy "vendor_cache_insert_own"
  on public.vendor_cache for insert
  with check (user_id = auth.uid());

create policy "vendor_cache_update_own"
  on public.vendor_cache for update
  using (user_id = auth.uid());

create policy "vendor_cache_delete_own"
  on public.vendor_cache for delete
  using (user_id = auth.uid());

create trigger touch_vendor_cache
  before update on public.vendor_cache
  for each row execute function public.touch_updated_at();

-- -------------------------------------------------------------------------
-- receipt_line_items : optional, extracted by OCR when the receipt is
-- itemized. Useful later for splitting a single Costco receipt across
-- multiple Schedule C categories.
-- -------------------------------------------------------------------------
create table public.receipt_line_items (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references public.receipts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  description text,
  quantity numeric(10, 2),
  unit_price_cents bigint,
  total_cents bigint,
  category_id uuid references public.categories (id) on delete set null,
  ordering int not null default 0,
  created_at timestamptz not null default now()
);

create index line_items_receipt_idx on public.receipt_line_items (receipt_id, ordering);
create index line_items_user_idx on public.receipt_line_items (user_id);

alter table public.receipt_line_items enable row level security;

create policy "line_items_select_own"
  on public.receipt_line_items for select using (auth.uid() = user_id);
create policy "line_items_insert_own"
  on public.receipt_line_items for insert with check (auth.uid() = user_id);
create policy "line_items_update_own"
  on public.receipt_line_items for update using (auth.uid() = user_id);
create policy "line_items_delete_own"
  on public.receipt_line_items for delete using (auth.uid() = user_id);

-- -------------------------------------------------------------------------
-- Add a couple columns to receipts that we want now.
-- -------------------------------------------------------------------------
alter table public.receipts
  add column if not exists ocr_provider text,
  add column if not exists ocr_error text,
  add column if not exists thumbnail_path text,
  add column if not exists vendor_normalized text;

create index if not exists receipts_vendor_norm_idx
  on public.receipts (user_id, vendor_normalized);

-- -------------------------------------------------------------------------
-- Helper view: receipts_with_category — saves a join in the client
-- -------------------------------------------------------------------------
create or replace view public.receipts_with_category
  with (security_invoker = true)
as
select
  r.*,
  c.name as category_name,
  c.schedule_c_line as category_line
from public.receipts r
left join public.categories c on c.id = r.category_id;

-- -------------------------------------------------------------------------
-- Helper RPC: increment vendor cache hit_count atomically.
-- Used by the categorize-receipt edge function.
-- -------------------------------------------------------------------------
create or replace function public.bump_vendor_cache(
  p_vendor_normalized text,
  p_user_id uuid default null
) returns void
language sql
security definer
set search_path = public
as $$
  update public.vendor_cache
  set hit_count = hit_count + 1, updated_at = now()
  where vendor_normalized = p_vendor_normalized
    and (user_id is not distinct from p_user_id);
$$;

revoke all on function public.bump_vendor_cache(text, uuid) from public;
grant execute on function public.bump_vendor_cache(text, uuid) to authenticated, service_role;
