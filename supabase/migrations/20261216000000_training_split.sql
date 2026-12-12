-- =============================================================================
-- Weekly split preference.
-- Migration: 20261216000000_training_split
--
-- auto = by the number of training days (2-3 full body with a rotating focus,
-- 4 upper/lower, 5+ push/pull/legs); or one of them always.
-- Safe to run more than once.
-- =============================================================================
alter table public.training_prefs add column if not exists split text not null default 'auto';
alter table public.training_prefs drop constraint if exists training_prefs_split_check;
alter table public.training_prefs add constraint training_prefs_split_check
  check (split in ('auto', 'full', 'upper_lower', 'ppl'));
