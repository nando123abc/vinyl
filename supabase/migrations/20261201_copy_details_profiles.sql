-- Vault: special-copy details + per-account settings. ADDITIVE ONLY, safe to run while the
-- current site is live (no existing column changes; old code ignores the new columns).
-- Run before deploying the code that reads them. Safe to re-run.

begin;

-- ── Copy details on records ──────────────────────────────────────────────────────────
-- release_type: official (default when null) | unofficial (bootleg) | reproduction | promo
alter table public.records add column if not exists release_type   text;
-- variants: what makes this physical copy special, e.g. {signed,limited,coloured-vinyl}
alter table public.records add column if not exists variants       text[] not null default '{}';
-- edition_number: e.g. '142 / 500' for numbered / limited copies
alter table public.records add column if not exists edition_number text;
-- Discogs release id when the record was matched on Discogs
alter table public.records add column if not exists discogs_id     integer;
-- Where you bought it (shop, website, seller) for spending analytics
alter table public.records add column if not exists purchased_from text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'records_release_type_check') then
    alter table public.records add constraint records_release_type_check
      check (release_type is null or release_type in ('official', 'unofficial', 'reproduction', 'promo'));
  end if;
end $$;

create index if not exists records_variants_idx on public.records using gin (variants);

-- Signed-in owners can read them (anon gets nothing new).
grant select (release_type, variants, edition_number, discogs_id, purchased_from) on public.records to authenticated;

-- ── Per-account settings ─────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  enabled_types text[] not null default '{music,video,game}',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint profiles_enabled_types_check
    check (cardinality(enabled_types) >= 1 and enabled_types <@ array['music','video','game']::text[])
);

alter table public.profiles enable row level security;
revoke all on table public.profiles from anon;
grant select, insert, update on table public.profiles to authenticated;

drop policy if exists "own profile read"   on public.profiles;
drop policy if exists "own profile insert" on public.profiles;
drop policy if exists "own profile update" on public.profiles;
create policy "own profile read"   on public.profiles for select to authenticated using (user_id = auth.uid());
create policy "own profile insert" on public.profiles for insert to authenticated with check (user_id = auth.uid());
create policy "own profile update" on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Existing owners keep everything visible and skip the "What do you collect?" screen.
-- (Accounts added later get that screen on first sign-in.)
insert into public.profiles (user_id)
select user_id from public.app_owners
on conflict (user_id) do nothing;

commit;

-- ── Verify ───────────────────────────────────────────────────────────────────────────
--   select column_name from information_schema.columns
--    where table_schema = 'public' and table_name = 'records'
--      and column_name in ('release_type','variants','edition_number','discogs_id','purchased_from');   → 5 rows
--   select * from public.profiles;   → one row per owner, enabled_types = {music,video,game}
