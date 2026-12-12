-- =============================================================================
-- How hard the week is: normal or hard (more sets toward the top of the
-- evidence ranges, one more HIIT block a week). Safe to run more than once.
-- Migration: 20261221000000_training_intensity
-- =============================================================================
alter table public.training_prefs add column if not exists intensity text not null default 'normal';
alter table public.training_prefs drop constraint if exists training_prefs_intensity_check;
alter table public.training_prefs add constraint training_prefs_intensity_check check (intensity in ('normal', 'hard'));
