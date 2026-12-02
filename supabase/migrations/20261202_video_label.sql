-- Vault: label / distributor + spine number (Criterion, GKIDS, Arrow…). ADDITIVE ONLY, safe to
-- run while the current site is live (old code ignores the new columns). Safe to re-run.
-- Run before deploying the code that saves them.
--
-- Combo packs (4K UHD + Blu-ray + Digital) need no schema change: they are stored in the
-- existing `format` column as "4K UHD + Blu-ray + Digital".

begin;

-- Label / distributor, e.g. 'Criterion Collection', 'GKIDS', 'Arrow Video'
alter table public.records add column if not exists label        text;
-- Spine number for numbered lines (Criterion #1234), kept as text ('1234', '99a')
alter table public.records add column if not exists spine_number text;

create index if not exists records_label_idx on public.records (owner_id, label);

-- Signed-in owners can read them (anon gets nothing new).
grant select (label, spine_number) on public.records to authenticated;

commit;

-- Check:
--   select column_name from information_schema.columns
--   where table_schema = 'public' and table_name = 'records' and column_name in ('label', 'spine_number');
