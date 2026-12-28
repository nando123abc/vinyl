-- Vault: owner read/write policies, added now (additive), plus a readable-own-row policy on admins.
--
-- WHY: public.admins has RLS switched on with NO policies, so no signed-in user can read it.
-- The existing records policy "admins can read/write" looks the user up in admins, finds
-- nothing, and returns zero rows: the signed-in catalogue is empty and the classic /admin says
-- "not in the admin allowlist" (production included).
--
-- WHAT THIS DOES (nothing is removed; policies are OR'ed):
--   1. admins: each signed-in user may read only their own row → the classic /admin and the
--      old "admins can read/write" policy work again. Writes stay blocked (no write policies,
--      and write grants revoked).
--   2. records: owners (accounts on app_owners) can read/insert/update/delete THEIR OWN rows
--      (owner_id = auth.uid()). This is the per-account model; it no longer depends on admins.
-- The old public read policy is untouched, so the live public site keeps working.
-- The lock-down file (20261130b) later drops the old policies.
--
-- Requires 20261130_accounts.sql (owner_id, app_owners, is_owner()). Safe to re-run.
-- Supersedes 20261129b_secure_admins.sql (no need to run that one separately).

begin;

-- ── 1. admins: read own row only ─────────────────────────────────────────────────────
alter table public.admins enable row level security;
revoke insert, update, delete, truncate on table public.admins from anon, authenticated;
revoke all on table public.admins from anon;
grant select on table public.admins to authenticated;

drop policy if exists admins_select_own on public.admins;
create policy admins_select_own on public.admins
  for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));

-- ── 2. records: owner-only policies (alongside the existing ones for now) ────────────
drop policy if exists "owner can read"   on public.records;
drop policy if exists "owner can insert" on public.records;
drop policy if exists "owner can update" on public.records;
drop policy if exists "owner can delete" on public.records;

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

commit;

-- ── Verify (simulates your signed-in session; read-only) ─────────────────────────────
-- set local role authenticated;
-- select set_config('request.jwt.claims',
--   '{"sub":"<your user id>","email":"<your email>","role":"authenticated"}', true);
-- select (select count(*) from public.records) as records_visible,
--        (select count(*) from public.admins)  as admins_rows_visible;
--   → records_visible = your record count, admins_rows_visible = 1
