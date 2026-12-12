-- =============================================================================
-- What is near what at each training place, for supersets: yes/no answers
-- {"bar_dips": true, "bar_weights": false, "dips_weights": false}. Asked one
-- at a time when they matter; editable in the place settings. Replaces the
-- single stations_close answer (still read when set). Safe to run more than once.
-- Migration: 20261222000000_place_spots
-- =============================================================================
alter table public.training_locations add column if not exists spots jsonb not null default '{}'::jsonb;
