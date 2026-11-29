-- Vault: make the collection private, one vault per account (step 2 of 2: the lock-down).
--
-- ⚠️  RUN ONLY AFTER the redesign branch is merged to main AND deployed to production.
--     Until then production reads the collection anonymously, and this would blank it.
--     Requires 20261130_accounts.sql (owner_id, app_owners, is_owner()) to have run first.
--
-- BEFORE RUNNING:
--   1. Supabase → Authentication → Sign In / Providers → turn OFF "Allow new users to sign up".
--   2. Make sure you can sign in on the new front page with email + password
--      (use "Forgot password?" once to set a password if your account only used magic links).
--   3. Run Step A and compare the policy names with the DROP list in Step C.
--      If you see other names, add them to Step C before running.

-- ── Step A: current policies (read-only) ─────────────────────────────────────────────
-- select policyname, cmd, roles, qual, with_check from pg_policies
--  where schemaname = 'public' and tablename = 'records';
-- From backup.sql these were:
--   "anon can read records"  (SELECT, auth.role() = 'anon')        ← makes the data public
--   "admins can read/write"  (ALL, email in public.admins)
--   admin_insert_records / admin_update_records / admin_delete_records (public.is_admin())

begin;

-- ── Step B: every row must have an owner from now on ─────────────────────────────────
-- (20261130_accounts.sql assigned all existing rows; new rows default to auth.uid().)
do $$
begin
  if exists (select 1 from public.records where owner_id is null) then
    raise exception 'Some records have no owner_id. Re-run the backfill in 20261130_accounts.sql first.';
  end if;
end $$;
alter table public.records alter column owner_id set not null;

-- ── Step C: replace the old policies with owner-only ones ────────────────────────────
alter table public.records enable row level security;

drop policy if exists "anon can read records"  on public.records;
drop policy if exists "admins can read/write"  on public.records;
drop policy if exists admin_insert_records     on public.records;
drop policy if exists admin_update_records     on public.records;
drop policy if exists admin_delete_records     on public.records;
-- Older names that may exist too (harmless if absent):
drop policy if exists anon_read_records        on public.records;
drop policy if exists auth_read_records        on public.records;

drop policy if exists "owner can read"   on public.records;
drop policy if exists "owner can insert" on public.records;
drop policy if exists "owner can update" on public.records;
drop policy if exists "owner can delete" on public.records;

-- Own rows only, and only for accounts on the app_owners allow-list.
create policy "owner can read" on public.records
  for select to authenticated
  using (owner_id = auth.uid() and public.is_owner());

create policy "owner can insert" on public.records
  for insert to authenticated
  with check (owner_id = auth.uid() and public.is_owner());

create policy "owner can update" on public.records
  for update to authenticated
  using (owner_id = auth.uid() and public.is_owner())
  with check (owner_id = auth.uid() and public.is_owner());

create policy "owner can delete" on public.records
  for delete to authenticated
  using (owner_id = auth.uid() and public.is_owner());

-- Belt and braces: anon has no table access at all (it used to have column-level SELECT).
revoke all on table public.records from anon;

commit;

-- ── Verify ───────────────────────────────────────────────────────────────────────────
-- 1. Private window on the site: only the front page; /dashboard redirects to /.
-- 2. Signed out, the REST API returns nothing:
--      curl "$SUPABASE_URL/rest/v1/records?select=id" -H "apikey: <publishable key>"
--      → [] or a permission error (either is fine; no rows).
-- 3. Signed in: your catalogue, dashboard and admin work as before.
-- 4. select policyname from pg_policies where schemaname='public' and tablename='records';
--      → only the four "owner can …" policies.
--
-- The old public.admins table and public.is_admin() are no longer used by records policies.
-- They can stay (the classic /admin page still reads admins to show its banner).
