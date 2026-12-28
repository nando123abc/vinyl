-- Vault: per-account vaults (step 1 of 2) + price paid / acquired on.
--
-- ADDITIVE ONLY, safe to run now while the old public site is live:
--   - records.owner_id: who owns each item. Defaults to the signed-in user (auth.uid()) on insert,
--     so the classic /admin keeps working and tags new rows automatically.
--   - existing rows are assigned to YOUR account (set your email below).
--   - records.price_paid, records.acquired_on (from the updated handoff).
--   - app_owners allow-list + is_owner(): which accounts may use the vault at all.
-- Nothing is locked down here. The lock-down (owner-only policies, dropping the public read
-- policy) is a separate file that runs only after the new code is live.
--
-- BEFORE RUNNING: replace you@example.com below with the email you sign in with.
-- Re-running is harmless.

begin;

-- ── Columns ──────────────────────────────────────────────────────────────────────────
alter table public.records add column if not exists owner_id    uuid default auth.uid() references auth.users (id);
alter table public.records add column if not exists price_paid  numeric(10,2);
alter table public.records add column if not exists acquired_on date;   -- when you got it (dashboard uses this, falls back to created_at)

create index if not exists records_owner_id_idx on public.records (owner_id);

-- Signed-in users can read the new columns. (anon gets nothing new: price is private, and
-- after the lock-down anon reads nothing at all.)
grant select (owner_id, price_paid, acquired_on) on public.records to authenticated;

-- ── Owners allow-list ────────────────────────────────────────────────────────────────
create table if not exists public.app_owners (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_owners enable row level security;
-- No policies: nobody can read or change app_owners through the API. Manage it here only.
revoke all on table public.app_owners from anon, authenticated;

-- security definer so policies and the app can ask "is this user allowed?" without
-- being able to read the table itself.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.app_owners where user_id = auth.uid());
$$;
revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to authenticated;

-- ── Your account: allow-list it and take ownership of the existing collection ────────
do $$
declare
  my_email text := 'you@example.com';   -- ← CHANGE THIS
  my_id uuid;
begin
  select id into my_id from auth.users where lower(email) = lower(my_email);
  if my_id is null then
    raise exception 'No auth user with email %. Check Authentication → Users.', my_email;
  end if;

  insert into public.app_owners (user_id) values (my_id) on conflict do nothing;
  update public.records set owner_id = my_id where owner_id is null;
end $$;

commit;

-- ── Verify ───────────────────────────────────────────────────────────────────────────
--   select count(*) filter (where owner_id is null) as unowned, count(*) as total from public.records;
--     → unowned = 0
--   select u.email from public.app_owners o join auth.users u on u.id = o.user_id;
--     → your email
--
-- ── Adding your partner later ────────────────────────────────────────────────────────
-- 1. Authentication → Users → Add user (email + password, or "Send invite").
-- 2. insert into public.app_owners (user_id)
--      select id from auth.users where lower(email) = lower('partner@example.com');
-- Their vault starts empty; they only ever see rows they own.
