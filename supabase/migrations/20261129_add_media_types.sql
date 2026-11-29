-- Vault: add Video + Games support to the existing public.records table.
-- RECORDS_TABLE = 'records' (src/lib/db.js / NEXT_PUBLIC_SUPABASE_RECORDS_TABLE).
--
-- ADDITIVE ONLY: no renames, drops or type changes. Existing rows become media_type = 'music'.
-- Safe to run while the current site is live; today's code never selects the new columns,
-- and admin inserts that omit them get the defaults.
-- Every statement is idempotent, so re-running is harmless.
--
-- Run in the Supabase SQL editor (same project used by Vercel production + previews).

begin;

-- What kind of item this is
alter table public.records add column if not exists media_type text not null default 'music';
alter table public.records add column if not exists sub_type   text;          -- video: 'movie' | 'tv'

-- Generic title/creator for video + games (music keeps using album/artist)
alter table public.records add column if not exists title   text;
alter table public.records add column if not exists creator text;             -- director / showrunner / developer

-- Games
alter table public.records add column if not exists platform    text;         -- 'PS5', 'Switch', ...
alter table public.records add column if not exists play_status text;         -- 'unplayed' | 'playing' | 'finished'

-- Shared collection details
alter table public.records add column if not exists edition     text;         -- 'Steelbook', 'Criterion', ...
alter table public.records add column if not exists location    text;         -- 'Shelf B · Row 2'
alter table public.records add column if not exists condition   text;         -- 'Sealed', 'Like new', ...
alter table public.records add column if not exists lent_to     text;
alter table public.records add column if not exists is_wishlist boolean not null default false;

-- Music-only grading (Goldmine scale: M, NM, VG+, VG, G+, G, F, P)
alter table public.records add column if not exists media_grade  text;
alter table public.records add column if not exists sleeve_grade text;

-- Video-only disc details
alter table public.records add column if not exists hdr        text;          -- 'Dolby Vision, HDR10'
alter table public.records add column if not exists audio      text;          -- 'Dolby Atmos'
alter table public.records add column if not exists region     text;
alter table public.records add column if not exists disc_count integer;
alter table public.records add column if not exists seasons    text;          -- '1–5' for TV

-- External metadata IDs
alter table public.records add column if not exists tmdb_id   integer;
alter table public.records add column if not exists tmdb_type text;           -- 'movie' | 'tv'
alter table public.records add column if not exists igdb_id   integer;

-- Guard rails (every existing row already satisfies these)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'records_media_type_check') then
    alter table public.records add constraint records_media_type_check
      check (media_type in ('music', 'video', 'game'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'records_sub_type_check') then
    alter table public.records add constraint records_sub_type_check
      check (sub_type is null or sub_type in ('movie', 'tv'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'records_play_status_check') then
    alter table public.records add constraint records_play_status_check
      check (play_status is null or play_status in ('unplayed', 'playing', 'finished'));
  end if;
end $$;

create index if not exists records_media_type_idx on public.records (media_type);

-- Column-level read grants.
-- The anon role only has SELECT on an explicit column list (cost_cents is deliberately
-- excluded). New columns are NOT readable until granted here, so without this the public
-- catalogue would fail with "permission denied" once Phase 3 selects them.
-- authenticated is included too in case it was also restricted to column grants
-- (restore_public_records.sql does that); harmless if it already has table-level SELECT.
-- cost_cents remains hidden from anon.
grant select (
  media_type, sub_type, title, creator,
  platform, play_status,
  edition, location, condition, lent_to, is_wishlist,
  media_grade, sleeve_grade,
  hdr, audio, region, disc_count, seasons,
  tmdb_id, tmdb_type, igdb_id
) on public.records to anon, authenticated;

commit;

-- Row Level Security: existing row policies (anon read, admin read/write) cover the new
-- columns automatically. INSERT/UPDATE for authenticated is table-level, so admins can
-- write the new columns with no further grants.

-- ===== Sanity checks after running =====
-- 1) Every existing row is music:
--    select media_type, count(*) from public.records group by 1;
-- 2) New columns exist:
--    select column_name, data_type, column_default from information_schema.columns
--    where table_schema = 'public' and table_name = 'records' order by ordinal_position;
-- 3) anon can read the new columns but still not cost_cents:
--    select has_column_privilege('anon', 'public.records', 'media_type', 'select');  -- true
--    select has_column_privilege('anon', 'public.records', 'cost_cents', 'select');  -- false

-- ===== Rollback (only if ever needed; not part of the migration) =====
-- Dropping columns is destructive once data exists. If the migration must be undone before
-- any video/game rows are added:
--   alter table public.records drop constraint if exists records_media_type_check,
--     drop constraint if exists records_sub_type_check,
--     drop constraint if exists records_play_status_check;
--   drop index if exists records_media_type_idx;
--   alter table public.records drop column if exists media_type, drop column if exists sub_type, ... ;
