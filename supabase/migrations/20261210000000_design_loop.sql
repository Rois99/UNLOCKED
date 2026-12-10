-- ════════════════════════════════════════════════════════════════════════════
-- The "full loop" design: avatar for the muscle map, attempt days for
-- trophies, and training partners with a shared weekly streak.
--
-- Every table is private to its owner(s) through RLS. The app reads and
-- writes through the service role after checking the user on the server, so
-- the policies are the second line of defence.
-- ════════════════════════════════════════════════════════════════════════════

-- ── Avatar (drawn figure, no photo) ───────────────────────────────────────────
-- { build: slim|regular|broad, skin: #hex, hairStyle: short|buzz|curly|long|bald,
--   hairColor: #hex, beard: bool }. Null = the default figure.
alter table public.profiles add column if not exists avatar jsonb;

-- ── Attempt days ──────────────────────────────────────────────────────────────
-- A planned, filmed attempt at a goal's target (e.g. 30 pull-ups in a row).
-- Passing a trophy goal unlocks its skill.
create table if not exists public.attempts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  user_goal_id    uuid not null references public.user_goals (id) on delete cascade,
  exercise_id     text not null references public.exercises (id),
  target_value    integer not null check (target_value > 0),
  scheduled_date  date not null,
  status          text not null default 'scheduled'
                  check (status in ('scheduled', 'passed', 'failed', 'cancelled')),
  result_value    integer check (result_value >= 0),
  finished_at     timestamptz,
  created_at      timestamptz not null default now()
);

-- At most one open attempt per goal.
create unique index if not exists attempts_one_open
  on public.attempts (user_goal_id) where status = 'scheduled';
create index if not exists attempts_user on public.attempts (user_id, scheduled_date desc);

alter table public.attempts enable row level security;
drop policy if exists "attempts: own" on public.attempts;
create policy "attempts: own" on public.attempts for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ── Training partners ─────────────────────────────────────────────────────────
-- Two people, each on their own plan. A week counts for the shared streak
-- when both reach their planned workouts.
create table if not exists public.partnerships (
  id            uuid primary key default gen_random_uuid(),
  inviter_id    uuid not null references public.profiles (id) on delete cascade,
  invitee_id    uuid not null references public.profiles (id) on delete cascade,
  status        text not null default 'pending' check (status in ('pending', 'active', 'ended')),
  created_at    timestamptz not null default now(),
  accepted_at   timestamptz,
  ended_at      timestamptz,
  check (inviter_id <> invitee_id)
);

-- One live partnership (pending or active) per person, either side.
create unique index if not exists partnerships_live_inviter on public.partnerships (inviter_id) where status in ('pending', 'active');
create unique index if not exists partnerships_live_invitee on public.partnerships (invitee_id) where status in ('pending', 'active');

alter table public.partnerships enable row level security;
drop policy if exists "partnerships: members" on public.partnerships;
create policy "partnerships: members" on public.partnerships for select
  using (auth.uid() in (inviter_id, invitee_id));

-- "Send encouragement": a small nudge shown on the partner's Today screen.
create table if not exists public.partner_nudges (
  id              uuid primary key default gen_random_uuid(),
  partnership_id  uuid not null references public.partnerships (id) on delete cascade,
  from_id         uuid not null references public.profiles (id) on delete cascade,
  to_id           uuid not null references public.profiles (id) on delete cascade,
  created_at      timestamptz not null default now(),
  seen_at         timestamptz
);

create index if not exists partner_nudges_to on public.partner_nudges (to_id, created_at desc);

alter table public.partner_nudges enable row level security;
drop policy if exists "nudges: members" on public.partner_nudges;
create policy "nudges: members" on public.partner_nudges for select
  using (auth.uid() in (from_id, to_id));
