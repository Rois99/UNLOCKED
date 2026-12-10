-- ════════════════════════════════════════════════════════════════════════════
-- Training periods, pauses and partner invite links (decisions doc,
-- "חבר אימון ורצף משותף"; screen spec, "המסלול שלי → תקופה").
--
--  training_periods  — a commitment of N weeks at the user's weekly plan.
--                      At the end it becomes a process achievement on the profile.
--  period_pauses     — a pause pushes the end of the period back instead of
--                      skipping it; at most 15% of the period's days in total.
--                      A partner's pause freezes the shared streak.
--  partner_invites   — single-use invite links shared over WhatsApp. There is
--                      no user search: joining is only through a link.
-- ════════════════════════════════════════════════════════════════════════════

create table if not exists public.training_periods (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles (id) on delete cascade,
  weeks          smallint not null check (weeks between 2 and 26),
  days_per_week  smallint not null check (days_per_week between 1 and 7),
  started_on     date not null,
  status         text not null default 'active' check (status in ('active', 'completed', 'ended')),
  saved_weeks    smallint,                -- filled when the period closes
  pause_days     smallint,                -- filled when the period closes
  closed_on      date,
  created_at     timestamptz not null default now()
);

create unique index if not exists training_periods_one_active on public.training_periods (user_id) where status = 'active';
create index if not exists training_periods_user on public.training_periods (user_id, started_on desc);

alter table public.training_periods enable row level security;
drop policy if exists "periods: own" on public.training_periods;
create policy "periods: own" on public.training_periods for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.period_pauses (
  id          uuid primary key default gen_random_uuid(),
  period_id   uuid not null references public.training_periods (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  starts_on   date not null,
  ends_on     date not null,              -- inclusive
  created_at  timestamptz not null default now(),
  check (ends_on >= starts_on)
);

create index if not exists period_pauses_user on public.period_pauses (user_id, starts_on desc);

alter table public.period_pauses enable row level security;
drop policy if exists "pauses: own" on public.period_pauses;
create policy "pauses: own" on public.period_pauses for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.partner_invites (
  token       text primary key check (char_length(token) between 16 and 64),
  inviter_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '14 days',
  used_by     uuid references public.profiles (id) on delete set null,
  used_at     timestamptz
);

create index if not exists partner_invites_inviter on public.partner_invites (inviter_id, created_at desc);

alter table public.partner_invites enable row level security;
drop policy if exists "invites: own" on public.partner_invites;
create policy "invites: own" on public.partner_invites for select using (auth.uid() = inviter_id);
