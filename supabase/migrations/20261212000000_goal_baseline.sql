-- Opening-check number per goal.
--
-- Onboarding asks "how many can you do" for the hardest stage the user can
-- reach; that number used to pick the stage and was then thrown away, so the
-- first workout started at the stage minimum (15 pull-ups reported → 3 × 1).
-- The planner now starts the stage's exercise from it (lib/training/rules.ts,
-- plannedValue) until there are sessions logged after baseline_at.
alter table public.user_goals
  add column if not exists baseline_value integer check (baseline_value between 0 and 999),
  add column if not exists baseline_at    timestamptz not null default now();
