-- ════════════════════════════════════════════════════════════════════════════
-- Embers (גחלים): the in-game currency.
--
--  coin_ledger   — every earn and spend, one row each. The balance is the sum.
--                  `ref` makes each award happen once (e.g. "period:<id>:week:3").
--  spend_coins() — spends atomically: locks the user's ledger, checks the
--                  balance, writes the row. Only the server (service role) calls it.
--  training_periods.bonus_pause_days — pause days bought with embers.
-- ════════════════════════════════════════════════════════════════════════════

create table if not exists public.coin_ledger (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  amount      integer not null check (amount <> 0),
  reason      text not null,
  ref         text not null,
  created_at  timestamptz not null default now(),
  unique (user_id, ref)
);

create index if not exists coin_ledger_user on public.coin_ledger (user_id, created_at desc);

alter table public.coin_ledger enable row level security;
drop policy if exists "coins: read own" on public.coin_ledger;
create policy "coins: read own" on public.coin_ledger for select using (auth.uid() = user_id);

alter table public.training_periods add column if not exists bonus_pause_days smallint not null default 0;

create or replace function public.spend_coins(p_user uuid, p_amount integer, p_reason text, p_ref text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  bal integer;
begin
  if p_amount <= 0 then raise exception 'amount must be positive'; end if;
  perform pg_advisory_xact_lock(hashtext('coins:' || p_user::text));
  select coalesce(sum(amount), 0) into bal from public.coin_ledger where user_id = p_user;
  if bal < p_amount then return -1; end if;
  insert into public.coin_ledger (user_id, amount, reason, ref) values (p_user, -p_amount, p_reason, p_ref);
  return bal - p_amount;
end;
$$;

revoke all on function public.spend_coins(uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.spend_coins(uuid, integer, text, text) to service_role;
