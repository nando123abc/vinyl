-- Vault: a fourth collection type, "Print" (books, comics, manga, magazines).
-- Safe to run while the current site is live. Safe to re-run.
-- Run before deploying the code that saves Print items.
--
-- What changes:
--   * records.media_type may now also be 'print' (the check constraint is widened; every
--     existing row still passes, nothing is rewritten).
--   * profiles.enabled_types may now include 'print' (same: widened, not changed).
--   * three new nullable columns for Print items.
-- Not data changes: no existing rows are updated.

begin;

-- ── Allow media_type = 'print' ───────────────────────────────────────────────────────
alter table public.records drop constraint if exists records_media_type_check;
alter table public.records add constraint records_media_type_check
  check (media_type in ('music', 'video', 'game', 'print'));

-- ── Allow 'print' in a user's chosen collections ─────────────────────────────────────
alter table public.profiles drop constraint if exists profiles_enabled_types_check;
alter table public.profiles add constraint profiles_enabled_types_check
  check (cardinality(enabled_types) >= 1 and enabled_types <@ array['music','video','game','print']::text[]);

-- ── Print details ────────────────────────────────────────────────────────────────────
-- ISBN-10 / ISBN-13 as printed (kept as text: leading zeros, X check digits)
alter table public.records add column if not exists isbn           text;
-- Issue or volume, e.g. '#12', 'Vol. 3'
alter table public.records add column if not exists issue          text;
-- Open Library work key when matched there, e.g. 'OL45804W'
alter table public.records add column if not exists openlibrary_id text;
-- (Publisher reuses the `label` column from 20261202_video_label.sql.)

grant select (isbn, issue, openlibrary_id) on public.records to authenticated;

commit;

-- Check:
--   select conname, pg_get_constraintdef(oid) from pg_constraint
--   where conname in ('records_media_type_check', 'profiles_enabled_types_check');
