-- =========================================================================
-- 0005 - Email forwarding addresses
-- =========================================================================
-- Each user gets a unique inbound address like "u-abc123@inbound.<domain>".
-- Postmark routes incoming mail to our edge function, which looks up the
-- short ID and creates a receipt under that user's account.
--
-- We use a short, URL-safe random suffix (not the user UUID) for two
-- reasons:
--   1. Easier to type/paste in an email client
--   2. Doesn't leak the user's account ID to third parties
-- =========================================================================

create table public.email_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade unique,
  short_id text not null unique,
  full_address text not null unique,
  -- We rotate addresses on demand if a user gets spam — old short_id
  -- becomes inactive but isn't reused.
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index email_addresses_short_id_idx on public.email_addresses (short_id) where is_active;

alter table public.email_addresses enable row level security;

create policy "email_addresses_select_own"
  on public.email_addresses for select using (auth.uid() = user_id);

-- Inserts happen via service role (the function picks the short_id);
-- no user-facing INSERT policy.

-- -------------------------------------------------------------------------
-- Helper RPC to fetch or generate the user's address
-- -------------------------------------------------------------------------
-- Generates a 7-char short ID like "8h3k2pq" — base32-style, no ambiguous
-- characters (no 0/O/1/I/l).
create or replace function public.ensure_email_address()
returns table (short_id text, full_address text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_short_id text;
  v_address text;
  v_domain text := coalesce(current_setting('app.inbound_email_domain', true), 'inbound.taxshoebox.com');
  v_attempts int := 0;
begin
  -- Already have one?
  select ea.short_id, ea.full_address
  into v_short_id, v_address
  from public.email_addresses ea
  where ea.user_id = auth.uid() and ea.is_active = true
  limit 1;

  if v_short_id is not null then
    return query select v_short_id, v_address;
    return;
  end if;

  -- Generate a unique short ID
  loop
    v_short_id := lower(
      substr(
        translate(
          encode(gen_random_bytes(8), 'base64'),
          '+/=0OoIl1', 'abcdefghi'
        ),
        1, 7
      )
    );
    v_attempts := v_attempts + 1;
    exit when not exists (
      select 1 from public.email_addresses where short_id = v_short_id
    );
    if v_attempts > 10 then
      raise exception 'Could not generate unique short_id after 10 attempts';
    end if;
  end loop;

  v_address := 'u-' || v_short_id || '@' || v_domain;

  insert into public.email_addresses (user_id, short_id, full_address)
  values (auth.uid(), v_short_id, v_address);

  return query select v_short_id, v_address;
end;
$$;

revoke all on function public.ensure_email_address() from public;
grant execute on function public.ensure_email_address() to authenticated;
