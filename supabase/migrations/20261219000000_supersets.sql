-- =============================================================================
-- Supersets: the workout is done in pairs (two exercises back to back, then
-- one rest). Pairs are worked out from the exercises' muscles, so only the
-- choice is stored. Safe to run more than once.
-- Migration: 20261219000000_supersets
-- =============================================================================
alter table public.workouts add column if not exists supersets boolean not null default false;
