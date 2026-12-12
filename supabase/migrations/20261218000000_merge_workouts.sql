-- =============================================================================
-- Merging two of the week's workouts into one longer one.
-- Migration: 20261218000000_merge_workouts
--
-- schedule_overrides.merge_pending: the next regular workout covers two days'
-- focus (the week's days already went down by one).
-- schedule_overrides.merged_done: merged workouts done this week; each counts
-- as two in the weekly split. Safe to run more than once.
-- =============================================================================
alter table public.schedule_overrides add column if not exists merge_pending boolean not null default false;
alter table public.schedule_overrides add column if not exists merged_done smallint not null default 0;
