-- =========================================================================
-- 0011 - Reliable webhooks: forwarding addresses, email retries, billing order
-- =========================================================================
--   1. ensure_email_address() called gen_random_bytes(), which Supabase keeps
--      in the `extensions` schema. With search_path = public the call failed,
--      so no user could ever get a forwarding address.
--   2. receipts.inbound_message_id: Postmark retries a webhook that didn't
--      return 200. One email must still make exactly one receipt.
--   3. apply_subscription_event(): RevenueCat retries too, so an old event can
--      arrive after a newer one. Only the newest event may change access.
-- =========================================================================

-- -------------------------------------------------------------------------
-- 1. Forwarding address. gen_random_uuid() is built into Postgres, so this
--    needs no extension. Ten characters from a 31-letter alphabet with no
--    look-alikes (0/o, 1/i/l), because the address is typed by hand.
-- -------------------------------------------------------------------------
create or replace function public.ensure_email_address()
returns table (short_id text, full_address text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  c_alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  v_user uuid := auth.uid();
  v_domain text := coalesce(
    nullif(current_setting('app.inbound_email_domain', true), ''),
    'inbound.taxshoebox.com'
  );
  v_random bytea;
  v_short_id text;
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;

  if not exists (
    select 1 from public.email_addresses ea where ea.user_id = v_user and ea.is_active
  ) then
    -- Two UUIDs, skipping the bytes that hold their fixed version bits.
    v_random := substr(uuid_send(gen_random_uuid()), 1, 6)
             || substr(uuid_send(gen_random_uuid()), 1, 6);
    select string_agg(substr(c_alphabet, 1 + get_byte(v_random, i) % 31, 1), '' order by i)
      into v_short_id
      from generate_series(0, 9) as i;

    -- A second request at the same moment keeps the first one's address; an
    -- address that was switched off is replaced.
    insert into public.email_addresses as ea (user_id, short_id, full_address)
    values (v_user, v_short_id, 'u-' || v_short_id || '@' || v_domain)
    on conflict (user_id) do update
      set short_id = excluded.short_id,
          full_address = excluded.full_address,
          is_active = true
      where not ea.is_active;
  end if;

  return query
    select ea.short_id, ea.full_address
    from public.email_addresses ea
    where ea.user_id = v_user and ea.is_active;
end;
$$;

-- -------------------------------------------------------------------------
-- 2. One receipt per inbound email.
-- -------------------------------------------------------------------------
alter table public.receipts add column if not exists inbound_message_id text;

create unique index if not exists receipts_inbound_message_uniq
  on public.receipts (user_id, inbound_message_id)
  where inbound_message_id is not null;

-- -------------------------------------------------------------------------
-- 3. Newest billing event wins. Returns false when the event is older than
--    the one already applied. A single statement, so two webhooks arriving
--    together can't interleave.
-- -------------------------------------------------------------------------
alter table public.subscriptions add column if not exists last_event_at timestamptz;

create or replace function public.apply_subscription_event(
  p_user_id uuid,
  p_status text,
  p_product_id text,
  p_period_end timestamptz,
  p_event_at timestamptz
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.subscriptions as s
    (user_id, rc_app_user_id, status, product_id, current_period_end, last_event_at)
  values
    (p_user_id, p_user_id::text, p_status, p_product_id, p_period_end, p_event_at)
  on conflict (user_id) do update
    set status = excluded.status,
        product_id = coalesce(excluded.product_id, s.product_id),
        current_period_end = coalesce(excluded.current_period_end, s.current_period_end),
        last_event_at = excluded.last_event_at
    where s.last_event_at is null or s.last_event_at <= excluded.last_event_at;
  return found;
end;
$$;

-- p_user_id is caller-supplied: service role only, or anyone could grant
-- themselves a subscription.
revoke all on function public.apply_subscription_event(uuid, text, text, timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.apply_subscription_event(uuid, text, text, timestamptz, timestamptz)
  to service_role;
