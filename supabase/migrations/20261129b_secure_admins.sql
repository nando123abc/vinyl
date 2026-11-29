-- SUPERSEDED by 20261130a_owner_policies.sql, which includes this admins lock-down.
-- Kept for history; you do not need to run it.
--
-- SECURITY: lock down public.admins.
--
-- In backup.sql, public.admins has NO row-level security and `GRANT ALL ... TO anon`.
-- The publishable key is public (it ships in every page), so anyone could:
--   insert their own email into admins → sign in by magic link → write/delete records
--   (the "admins can read/write" policy on records trusts this table), or delete your row.
--
-- STEP 1: check the live state first (run on its own):
--   select relrowsecurity as rls_enabled from pg_class where oid = 'public.admins'::regclass;
--   select has_table_privilege('anon', 'public.admins', 'insert') as anon_can_insert,
--          has_table_privilege('authenticated', 'public.admins', 'insert') as authed_can_insert;
-- If rls_enabled = false or either *_can_insert = true, run the migration below.
--
-- After this:
--   - anon: no access at all.
--   - authenticated: can SELECT only their own row (what /admin, /admin/catalogue and the
--     records RLS policy need to check "is this user an admin?"). No insert/update/delete.
--   - Admins are managed only from the Supabase dashboard / SQL editor (service role).
-- Nothing in the app writes to admins, so no code changes are needed.

begin;

alter table public.admins enable row level security;

revoke all on table public.admins from anon;
revoke all on table public.admins from authenticated;
grant select on table public.admins to authenticated;
grant all on table public.admins to service_role;

drop policy if exists admins_select_own on public.admins;
create policy admins_select_own on public.admins
  for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));

commit;

-- STEP 2: verify (expect true / false / false):
--   select relrowsecurity from pg_class where oid = 'public.admins'::regclass;
--   select has_table_privilege('anon', 'public.admins', 'insert');
--   select has_table_privilege('authenticated', 'public.admins', 'insert');
-- Then sign in at /admin: it should still say "Signed in as admin."
--
-- Also worth a look (not changed here): the records policies admin_insert/update/delete_records
-- call public.is_admin(), which has an email hard-coded in it. Adding a second admin means
-- updating both the admins table and that function.
