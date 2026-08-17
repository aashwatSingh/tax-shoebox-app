-- =========================================================================
-- 0005 - Waitlist signups for the landing page
-- =========================================================================
-- Standalone table for marketing-site email captures. We collect minimal
-- info — email + optional segment — so we can later send launch updates.
-- Anonymous inserts are allowed (the marketing site uses the anon key);
-- reads are restricted to service role only.
-- =========================================================================

create table public.waitlist_signups (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  -- Optional hand-tagged audience segment ('rideshare', 'freelance_creative',
  -- 'real_estate', 'etsy_seller', 'other') so we can later sort messaging.
  segment text,
  -- The current biggest tax pain — free text from the signup form
  pain_point text,
  -- UTM-style attribution if we know where they came from
  source text,
  user_agent text,
  ip_hash text,                                  -- sha256(ip + salt) for soft dedup
  created_at timestamptz not null default now(),
  unique (email)
);

create index waitlist_created_at_idx on public.waitlist_signups (created_at desc);

alter table public.waitlist_signups enable row level security;

-- Anyone with the anon key can INSERT a signup, but they cannot read
-- the table back. This is the standard pattern for public form posts.
create policy "waitlist_anon_insert"
  on public.waitlist_signups for insert
  to anon, authenticated
  with check (true);

-- No SELECT policy for end users — only service_role can read the list.
-- (You'll query it from the Supabase dashboard or via service-role API.)
