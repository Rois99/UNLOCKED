-- =============================================================================
-- Owned weights per training place.
-- Migration: 20261215000000_owned_weights
--
-- The dumbbell and kettlebell sizes the user has at a place (kg each). The
-- planner snaps every weighted exercise to one of them, and the workout's
-- +/- steps between them. Empty = not listed (any weight, by the step).
-- Safe to run more than once.
-- =============================================================================
alter table public.training_locations add column if not exists dumbbell_kg   numeric(4, 1)[] not null default '{}';
alter table public.training_locations add column if not exists kettlebell_kg numeric(4, 1)[] not null default '{}';
