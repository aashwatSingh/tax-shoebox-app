-- =========================================================================
-- 0008 - Self-service account deletion
-- =========================================================================
-- App Store Guideline 5.1.1(v) requires apps that support account creation
-- to offer in-app account deletion. This lets an authenticated user delete
-- their own auth.users row; every public-schema table already cascades via
-- its `on delete cascade` foreign key to profiles/auth.users (receipts,
-- income_entries, mileage_trips, subscriptions, email_addresses, etc.), so
-- deleting the auth row is sufficient to erase all of a user's data.
--
-- SECURITY DEFINER is required because deleting from auth.users is outside
-- the `authenticated` role's normal privileges. search_path is pinned to
-- prevent hijacking, and the function only ever targets auth.uid() — never
-- a caller-supplied id — so it cannot be used to delete another user.
-- =========================================================================

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_own_account() from public;
grant execute on function public.delete_own_account() to authenticated;
