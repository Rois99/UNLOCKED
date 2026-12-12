-- =============================================================================
-- Extra workouts: add-ons after the day's workout (workouts.kind = 'extra',
-- style = 'extra:<option>'). They count in the week's volume but do not use a
-- training day. Before this runs, the app saves them as 'regular' with the
-- same style, so nothing breaks. Safe to run more than once.
-- Migration: 20261217000000_extra_workouts
-- =============================================================================
alter table public.workouts drop constraint if exists workouts_kind_check;
alter table public.workouts add constraint workouts_kind_check check (kind in ('regular', 'tabata', 'extra'));
