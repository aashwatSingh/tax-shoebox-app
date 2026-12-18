-- =========================================================================
-- 0010 - Rate-limit waitlist sign-ups per IP hash
-- =========================================================================
-- Each new waitlist row triggers a welcome email from the marketing site, so
-- unlimited sign-ups would let a script use us to email arbitrary addresses.
-- The site stores ip_hash = sha256(WAITLIST_IP_SALT + client IP); this
-- trigger refuses more than 5 new rows per ip_hash per rolling hour.
--
-- Enforced in the database, not in the web server, because serverless
-- instances don't share memory and the site has no service-role key to read
-- the table with (anon has no SELECT policy on it).
--
-- Rows with a NULL ip_hash (only possible via direct anon-key inserts, which
-- never send email) are not limited here.
-- =========================================================================

create index if not exists waitlist_ip_hash_recent_idx
  on public.waitlist_signups (ip_hash, created_at desc)
  where ip_hash is not null;

-- SECURITY DEFINER so the count can see rows the inserting anon role can't
-- read. It is a trigger function, so it can't be called through the API.
create or replace function public.enforce_waitlist_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recent int;
begin
  if new.ip_hash is null then
    return new;
  end if;

  -- Serialize concurrent sign-ups from the same IP hash so a burst can't
  -- all pass the count before any of them commits.
  perform pg_advisory_xact_lock(hashtext('waitlist_rate_limit:' || new.ip_hash));

  select count(*) into v_recent
  from public.waitlist_signups
  where ip_hash = new.ip_hash
    and created_at > now() - interval '1 hour';

  if v_recent >= 5 then
    -- 'TS429' is matched by marketing/src/lib/waitlist.ts
    raise exception 'waitlist rate limit exceeded' using errcode = 'TS429';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_waitlist_rate_limit() from public, anon, authenticated;

drop trigger if exists waitlist_rate_limit on public.waitlist_signups;
create trigger waitlist_rate_limit
  before insert on public.waitlist_signups
  for each row execute function public.enforce_waitlist_rate_limit();
