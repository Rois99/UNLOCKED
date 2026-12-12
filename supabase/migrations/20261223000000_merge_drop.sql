-- =============================================================================
-- Merging two workouts: remember which day was freed, so cancelling the merge
-- puts it back. Merges can now be planned for next week too (its own row).
-- Safe to run more than once.
-- Migration: 20261223000000_merge_drop
-- =============================================================================
alter table public.schedule_overrides add column if not exists merge_drop smallint;
