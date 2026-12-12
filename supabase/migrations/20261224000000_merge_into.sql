-- =============================================================================
-- Merging two workouts: the user picks both days, the one freed (merge_drop)
-- and the one that becomes the merged workout (merge_into). Safe to run more
-- than once.
-- Migration: 20261224000000_merge_into
-- =============================================================================
alter table public.schedule_overrides add column if not exists merge_into smallint;
