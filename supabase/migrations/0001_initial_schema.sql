-- =========================================================================
-- Tax Shoebox - 0001 initial schema
-- =========================================================================
-- Creates: profiles, receipts, mileage_trips, income_entries, categories,
-- subscriptions. Sets up Row-Level Security so each user can only see their
-- own data, and a trigger that auto-creates a profile row on signup.
-- =========================================================================

-- -------------------------------------------------------------------------
-- profiles : public-facing user data, mirrors auth.users 1:1
-- -------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  filer_status text check (filer_status in ('single', 'mfj', 'mfs', 'hoh', 'qw')) default 'single',
  business_type text check (business_type in ('sole_prop', 'llc', 'scorp', 'partnership', 'side_hustle')) default 'side_hustle',
  home_office_sqft int,
  home_total_sqft int,
  vehicle_year int,
  vehicle_make text,
  vehicle_model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

-- -------------------------------------------------------------------------
-- categories : Schedule C line items + custom user categories
-- Seeded with the standard IRS Schedule C categories so the app works
-- out of the box.
-- -------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade, -- null = system default
  name text not null,
  schedule_c_line text, -- e.g. "8 - Advertising"
  description text,
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

create index categories_user_id_idx on public.categories (user_id);

alter table public.categories enable row level security;

create policy "categories_select_own_or_system"
  on public.categories for select
  using (auth.uid() = user_id or is_system = true);

create policy "categories_insert_own"
  on public.categories for insert
  with check (auth.uid() = user_id and is_system = false);

create policy "categories_update_own"
  on public.categories for update
  using (auth.uid() = user_id and is_system = false);

create policy "categories_delete_own"
  on public.categories for delete
  using (auth.uid() = user_id and is_system = false);

-- Seed system categories (Schedule C lines)
insert into public.categories (name, schedule_c_line, description, is_system) values
  ('Advertising',           '8',  'Marketing, ads, business cards, website costs',                 true),
  ('Car & Truck Expenses',  '9',  'Mileage or actual vehicle expenses',                            true),
  ('Contract Labor',        '11', 'Payments to subcontractors and freelancers',                    true),
  ('Depreciation',          '13', 'Section 179 + other asset depreciation',                        true),
  ('Insurance',             '15', 'Business insurance (not health)',                               true),
  ('Interest - Mortgage',   '16a','Mortgage interest on business property',                        true),
  ('Interest - Other',      '16b','Business loan and credit card interest',                        true),
  ('Legal & Professional',  '17', 'Lawyers, accountants, professional services',                   true),
  ('Office Expense',        '18', 'Office supplies, stationery, postage',                          true),
  ('Rent - Equipment',      '20a','Equipment and machine rentals',                                 true),
  ('Rent - Other',          '20b','Office or studio rent',                                         true),
  ('Repairs & Maintenance', '21', 'Repairs to business property and equipment',                    true),
  ('Supplies',              '22', 'Materials and supplies used in your work',                      true),
  ('Taxes & Licenses',      '23', 'Business licenses, permits, payroll taxes',                     true),
  ('Travel',                '24a','Hotel, airfare, lodging for business trips',                    true),
  ('Meals',                 '24b','Business meals (50% deductible)',                               true),
  ('Utilities',             '25', 'Internet, phone, electric for the business',                    true),
  ('Wages',                 '26', 'Employee wages',                                                true),
  ('Other Expenses',        '27a','Anything that doesn''t fit elsewhere',                          true),
  ('Home Office',           '30', 'Calculated separately on Form 8829',                            true);

-- -------------------------------------------------------------------------
-- receipts : the heart of the product
-- -------------------------------------------------------------------------
create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  image_path text, -- path within the receipts storage bucket
  vendor text,
  total_cents bigint, -- store money as integer cents to avoid float pain
  tax_cents bigint,
  currency text default 'USD',
  txn_date date,
  category_id uuid references public.categories (id) on delete set null,
  notes text,
  source text check (source in ('camera', 'gallery', 'email_forward', 'gmail_sync')) default 'camera',
  ocr_status text check (ocr_status in ('pending', 'processing', 'done', 'failed', 'manual')) default 'pending',
  ocr_raw jsonb,
  is_business boolean default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index receipts_user_id_idx       on public.receipts (user_id);
create index receipts_user_date_idx     on public.receipts (user_id, txn_date desc);
create index receipts_user_category_idx on public.receipts (user_id, category_id);

alter table public.receipts enable row level security;

create policy "receipts_select_own" on public.receipts for select using (auth.uid() = user_id);
create policy "receipts_insert_own" on public.receipts for insert with check (auth.uid() = user_id);
create policy "receipts_update_own" on public.receipts for update using (auth.uid() = user_id);
create policy "receipts_delete_own" on public.receipts for delete using (auth.uid() = user_id);

-- -------------------------------------------------------------------------
-- mileage_trips
-- -------------------------------------------------------------------------
create table public.mileage_trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  start_lat double precision,
  start_lng double precision,
  end_lat double precision,
  end_lng double precision,
  start_address text,
  end_address text,
  distance_meters int not null,
  is_business boolean,        -- null = unclassified, awaiting user swipe
  purpose text,
  category_id uuid references public.categories (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index mileage_user_idx      on public.mileage_trips (user_id);
create index mileage_user_date_idx on public.mileage_trips (user_id, started_at desc);
create index mileage_unclassified_idx
  on public.mileage_trips (user_id, started_at desc)
  where is_business is null;

alter table public.mileage_trips enable row level security;

create policy "mileage_select_own" on public.mileage_trips for select using (auth.uid() = user_id);
create policy "mileage_insert_own" on public.mileage_trips for insert with check (auth.uid() = user_id);
create policy "mileage_update_own" on public.mileage_trips for update using (auth.uid() = user_id);
create policy "mileage_delete_own" on public.mileage_trips for delete using (auth.uid() = user_id);

-- -------------------------------------------------------------------------
-- income_entries : 1099s, invoices, deposits
-- -------------------------------------------------------------------------
create table public.income_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_name text not null,
  amount_cents bigint not null,
  currency text default 'USD',
  received_date date not null,
  source_type text check (source_type in ('1099_nec', '1099_k', 'invoice', 'cash', 'other')) default 'invoice',
  notes text,
  created_at timestamptz not null default now()
);

create index income_user_idx      on public.income_entries (user_id);
create index income_user_date_idx on public.income_entries (user_id, received_date desc);

alter table public.income_entries enable row level security;

create policy "income_select_own" on public.income_entries for select using (auth.uid() = user_id);
create policy "income_insert_own" on public.income_entries for insert with check (auth.uid() = user_id);
create policy "income_update_own" on public.income_entries for update using (auth.uid() = user_id);
create policy "income_delete_own" on public.income_entries for delete using (auth.uid() = user_id);

-- -------------------------------------------------------------------------
-- subscriptions : synced from RevenueCat webhook
-- -------------------------------------------------------------------------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade unique,
  rc_app_user_id text,
  product_id text,
  status text check (status in ('trialing', 'active', 'expired', 'cancelled', 'in_grace')),
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions enable row level security;

create policy "subs_select_own" on public.subscriptions for select using (auth.uid() = user_id);
-- Inserts/updates happen via service role from the RevenueCat webhook, so no
-- INSERT/UPDATE policies for end users.

-- -------------------------------------------------------------------------
-- Auto-create a profile when a user signs up
-- -------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'full_name',
      split_part(new.email, '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -------------------------------------------------------------------------
-- Touch updated_at on update
-- -------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger touch_profiles      before update on public.profiles      for each row execute function public.touch_updated_at();
create trigger touch_receipts      before update on public.receipts      for each row execute function public.touch_updated_at();
create trigger touch_mileage       before update on public.mileage_trips for each row execute function public.touch_updated_at();
create trigger touch_subscriptions before update on public.subscriptions for each row execute function public.touch_updated_at();
