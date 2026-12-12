-- =============================================================================
-- Supersets across stations: is the pull-up bar / dip bars close enough to the
-- weights and bench to go back and forth in a superset? Asked once per place
-- the first time it matters; null = not asked yet. Safe to run more than once.
-- Migration: 20261220000000_stations_close
-- =============================================================================
alter table public.training_locations add column if not exists stations_close boolean;
