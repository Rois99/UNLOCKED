import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { INVITE_COOKIE, readInvite } from '@/lib/social/invites';
import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import { ArrowUpIcon, CheckIcon, CupIcon, EmberCoinIcon, FlameIcon, ForwardIcon } from '@/components/ui/icons';
import EarnedToast from '@/components/fx/EarnedToast';
import { loadCoins } from '@/lib/coins/coins';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { localName } from '@/lib/i18n/dictionaries';
import { closeStaleWorkouts, planWorkout } from '@/lib/training/plan';
import { isoDate, loadHistory, loadPlannedWeeks, loadWeekPlan, toFinished } from '@/lib/training/history';
import { dayOf, pauseOn } from '@/lib/training/periodRules';
import { weekBalance } from '@/lib/training/rules';
import { loadPeriod } from '@/lib/training/period';
import { buildSeries, weeklySummary, weekStart } from '@/lib/progress';
import { weekTiles } from '@/lib/training/week';
import { isReady, loadGoals } from '@/lib/training/goals';
import { daysUntil, loadAttempts } from '@/lib/training/attempts';
import { duoWeek, loadPartnership, unseenNudge } from '@/lib/social/partner';
import { dayPart } from '@/lib/time';
import type { Weekday } from '@/types';
import { startWorkout } from '@/app/workout/actions';
import { loadPlaces, todaysLocation } from '@/lib/training/location';
import { pickPlace } from './actions';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

export default async function TodayPage() {
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const h = t.home;

  const coinsLoad = loadCoins(userId);   // starts now, awaited with the partner below
  const [, locationId] = await Promise.all([closeStaleWorkouts(userId), todaysLocation(userId)]);
  // Everything in one parallel wave; the loaders are cached per request.
  const [{ data: profile }, { data: consents }, { data: openWorkout }, places, goals, history, plan, attempts, partner, nudge, preview, period, plannedWeeks] =
    await Promise.all([
      supabaseAdmin.from('profiles').select('username').eq('id', userId).maybeSingle(),
      supabaseAdmin.from('consents').select('health_screening_at').eq('user_id', userId).maybeSingle(),
      supabaseAdmin.from('workouts').select('id').eq('user_id', userId).eq('status', 'in_progress').limit(1).maybeSingle(),
      loadPlaces(userId),
      loadGoals(userId, locale),
      loadHistory(userId),
      loadWeekPlan(userId),
      loadAttempts(userId),
      loadPartnership(userId),
      unseenNudge(userId),
      planWorkout(userId, t.planTexts, (ex) => localName(ex, locale), { locationId }),
      loadPeriod(userId),
      loadPlannedWeeks(userId),
    ]);

  // New users go through onboarding first: questionnaire, goals, routine, opening check.
  if (!consents?.health_screening_at || goals.length === 0) redirect('/onboarding');

  const username = profile?.username ?? '';
  const now      = new Date();
  const today    = now.getDay() as Weekday;
  const isTrainingDay = plan.days.includes(today);

  // ── Week strip and streak ───────────────────────────────────────────────
  const finished  = toFinished(history);
  const summary   = weeklySummary(finished, buildSeries(finished), plannedWeeks, now, period.frozen);
  const sunday    = weekStart(now).getTime();
  const doneDays  = history.filter((w) => Date.parse(w.finishedAt) >= sunday).map((w) => new Date(w.finishedAt).getDay() as Weekday);
  const tiles     = weekTiles(plan.days, doneDays, today);
  const doneCount = summary.thisWeek.workouts;
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const doneToday = !openWorkout && history.some((w) => Date.parse(w.finishedAt) >= todayStart);
  const planned   = plan.days.length;
  const weekMet   = planned > 0 && doneCount >= planned;
  // The week that would be saved next: the streak so far plus this one.
  const nextWeekN = weekMet ? summary.streak : summary.streak + 1;

  const balance = weekBalance(planned, [...new Set(doneDays)], today, doneToday);
  const weekShort = balance.short && planned > 1 ? balance : null;

  // ── Period and pause ────────────────────────────────────────────────────
  const pause = period.active ? pauseOn(period.pauses.filter((p) => p.periodId === period.active!.id), isoDate(now)) : null;
  const pausedUntil = pause ? dayOf(pause.endsOn).toLocaleDateString(locale === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'long' }) : null;

  // ── Today's workout preview ─────────────────────────────────────────────
  const nextDay = plan.days.find((d) => d > today) ?? plan.days[0];
  const label = openWorkout || isTrainingDay
    ? h.todaysWorkout(plan.minutes)
    : nextDay !== undefined ? h.nextWorkout(t.weekdays[nextDay], plan.minutes) : h.extraWorkout(plan.minutes);
  const title = preview.rows.map((r) => localName(r.exercise, locale)).join(', ');
  const location = places.find((p) => p.id === locationId) ?? places.find((p) => p.isDefault) ?? places[0];
  const place = location?.name ?? '';

  // ── Attempt day ─────────────────────────────────────────────────────────
  const open = attempts.find((a) => a.status === 'scheduled');
  const openGoal = open ? goals.find((g) => g.id === open.userGoalId) : undefined;
  const readyGoal = !open ? goals.find((g) => isReady(g)) : undefined;

  // ── Partner ─────────────────────────────────────────────────────────────
  const [duo, coins] = await Promise.all([
    partner?.status === 'active' ? duoWeek(userId, partner.other.id) : null,
    coinsLoad,
  ]);
  const earned = coins.fresh.reduce((n, a) => n + a.amount, 0);
  const incoming = partner ? null : await readInvite((await cookies()).get(INVITE_COOKIE)?.value);

  return (
    <AppShell active="today" nav={t.nav}>
      <header className="flex items-center justify-between px-[18px] pt-[18px]">
        <div className="flex items-center gap-2.5">
          <Link href="/profile" aria-label={t.nav.profile}
            className="flex size-[38px] items-center justify-center rounded-xl border border-line-2 bg-raised text-[15px] font-extrabold">
            {username.charAt(0).toUpperCase()}
          </Link>
          <div>
            <div className="text-xs text-muted">{isTrainingDay ? h.trainingDay : h.restDay}</div>
            <h1 className="text-[17px] font-extrabold">{h.greeting(dayPart(now), username)}</h1>
          </div>
        </div>
        <div className="flex flex-none items-center gap-1.5">
          {coins.enabled && (
            <Link href="/coins" aria-label={t.coins.chipLabel(coins.balance)}
              className="press flex h-[34px] items-center gap-[5px] rounded-[10px] border border-gold-line bg-gold-bg px-[9px] text-sm font-extrabold text-gold">
              <EmberCoinIcon size={16} /><span className="num">{coins.balance}</span>
            </Link>
          )}
          {summary.streak > 0 && (
            <Link href="/progress" className="press flex h-[34px] whitespace-nowrap items-center gap-[5px] rounded-[10px] border border-ember-line bg-ember-bg px-[11px] text-sm font-extrabold text-ember-2">
              <FlameIcon className="flicker text-ember" />{h.streakChip(summary.streak)}
            </Link>
          )}
        </div>
      </header>

      {earned > 0 && (
        <div className="mx-[18px] mt-3"><EarnedToast amount={earned} label={t.coins.earned(earned)} why={t.coins.earnedWhy} /></div>
      )}

      {nudge && partner && (
        <p className="mx-[18px] mt-3 rounded-xl border border-ember-line bg-ember-bg px-3.5 py-2.5 text-[13px] font-bold text-ember-soft">
          {h.nudge(partner.other.username)}
        </p>
      )}

      {/* ── This week ─────────────────────────────────────────────── */}
      <section className="mx-[18px] mt-4 rounded-2xl border border-line bg-surface p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-extrabold">{planned > 0 ? h.weekTitle(doneCount, planned) : t.progressScreen.weekTitle}</h2>
          <span className="text-xs text-muted">
            {planned === 0 ? h.noPlan : weekMet ? h.weekSaved : h.weekLeft(planned - doneCount, nextWeekN)}
          </span>
        </div>
        {planned > 0 && (
          <div className="mt-2.5 grid gap-2" style={{ gridTemplateColumns: `repeat(${planned}, minmax(0, 1fr))` }}>
            {tiles.map((tile, i) => (
              <div key={tile.weekday} style={{ animationDelay: `${0.15 + i * 0.06}s` }}
                className={`pop flex h-[46px] items-center justify-center gap-1.5 rounded-xl text-[13px] ${
                  tile.state === 'done' ? 'bg-ember font-extrabold text-ink'
                  : tile.state === 'today' ? 'border-2 border-ember font-extrabold text-ember-2'
                  : tile.state === 'missed' ? 'border-[1.5px] border-line-2 text-muted line-through decoration-muted/60'
                  : 'border-[1.5px] border-dashed border-line-3 text-muted'}`}>
                {tile.state === 'done' && <CheckIcon />}
                {t.weekdaysShort[tile.weekday]}{tile.state === 'today' && ` · ${h.todayTag}`}
              </div>
            ))}
          </div>
        )}
      </section>

      {weekShort && (
        <Link href="/week" className="mx-[18px] mt-2 block rounded-xl border border-ember-line bg-ember-bg px-3.5 py-2.5 text-[13px] hover:border-ember">
          <b className="text-ember-2">{t.week.shortTitle(weekShort.owed, weekShort.daysLeft)}</b>
          <span className="mt-0.5 block text-xs text-ember-soft">{t.week.shortBody}</span>
        </Link>
      )}
      <Link href="/period" className="mx-[18px] mt-1.5 flex h-9 items-center justify-between px-0.5 text-xs text-muted hover:text-soft">
        <span>{period.active ? t.period.chip(period.active.state.week, period.active.weeks) : t.period.startChip}</span>
        <ForwardIcon className="text-muted" />
      </Link>
      {pausedUntil && (
        <p className="mx-[18px] mt-1 rounded-xl border border-line-2 bg-surface px-3.5 py-2.5 text-[13px] font-bold text-soft">{t.period.pausedNow(pausedUntil)}</p>
      )}

      {/* ── Today's workout ───────────────────────────────────────── */}
      <section className="mx-[18px] mt-3 rounded-[20px] bg-paper p-[18px] text-ink">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-bold text-ember-ink">{label}</span>
          {place && <span className="truncate text-xs text-dim">{place}</span>}
        </div>
        {doneToday ? (
          <>
            <h2 className="mt-1.5 flex items-center gap-2 text-2xl font-black leading-[1.15]"><CheckIcon size={22} className="text-ember-ink" />{h.doneToday}</h2>
            <p className="mt-2 text-[13px] leading-[1.45] text-dim">{h.doneTodayBody}</p>
          </>
        ) : preview.rows.length > 0 ? (
          <h2 className="mt-1.5 text-2xl font-black leading-[1.15]">{title}</h2>
        ) : (
          <p className="mt-1.5 text-sm text-dim">{h.nothingFits}</p>
        )}
        {openWorkout ? (
          <p className="mt-2.5 rounded-xl bg-paper-2 px-3 py-2.5 text-[13px] leading-[1.45]">{h.openNote}</p>
        ) : !doneToday && preview.rows.length > 0 && (
          <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-paper-2 px-3 py-2.5 text-[13px] leading-[1.45]">
            <ArrowUpIcon className="mt-0.5 flex-none text-ember-ink" />
            <span><b>{h.whatChanged}</b> {preview.explanation}</span>
          </div>
        )}
        <form action={startWorkout}>
          <button type="submit" disabled={!openWorkout && preview.rows.length === 0}
            className={`mt-3.5 flex h-[54px] w-full items-center justify-center rounded-[14px] text-[17px] font-black hover:opacity-90 disabled:opacity-40 ${
              doneToday ? 'border border-dim/40 text-ink' : 'sweep bg-ink text-paper'}`}>
            {openWorkout ? h.resume : doneToday ? h.extra : h.start}
          </button>
        </form>
        {!openWorkout && !doneToday && preview.rows.length > 1 && (
          <form action={startWorkout} className="mt-1.5">
            <input type="hidden" name="short" value="1" />
            <button type="submit" className="h-11 w-full rounded-xl text-sm font-bold text-dim hover:bg-paper-2">{t.today2.short}</button>
          </form>
        )}
        {!openWorkout && !doneToday && isTrainingDay && (
          <Link href="/week" className="mt-1 flex h-10 items-center justify-center rounded-xl text-[13px] font-bold text-dim hover:bg-paper-2">{t.today2.move}</Link>
        )}
        {!openWorkout && places.length > 1 && (
          <form action={pickPlace} className="mt-1.5 flex items-center gap-2 border-t border-dim/20 pt-2.5">
            <label htmlFor="place" className="text-xs text-dim">{t.today2.place}</label>
            <select id="place" name="place" defaultValue={location?.id}
              className="h-10 min-w-0 flex-1 rounded-lg border border-dim/30 bg-paper-2 px-2 text-sm font-bold text-ink">
              {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button className="h-10 rounded-lg px-3 text-[13px] font-bold text-ember-ink hover:bg-paper-2">{t.today2.change}</button>
          </form>
        )}
      </section>

      {/* ── Goals ─────────────────────────────────────────────────── */}
      <section className="mx-[18px] mt-3 grid grid-cols-2 gap-2">
        {goals.map((g) => {
          const pct = g.target && g.best ? Math.min(100, Math.round((g.best / g.target) * 100)) : 0;
          return (
            <Link key={g.id} href="/progress" className="rounded-[14px] border border-line bg-surface p-3 hover:border-line-2">
              <div className="flex justify-between gap-1 text-xs text-muted">
                <span className="truncate">{g.exerciseName}{g.priority === 1 && ` · ${h.primary}`}</span>
                <span className="flex-none">{h.stage(g.stage)}</span>
              </div>
              <div className="num mt-1 text-[22px]">
                {g.best ?? '–'}{g.target && <span className="text-[13px] text-muted"> / {g.target}</span>}
              </div>
              <div className="mt-1.5 h-[5px] rounded-[5px] bg-line-2">
                <div className="grow-x h-full rounded-[5px] bg-paper" style={{ width: `${pct}%` }} />
              </div>
            </Link>
          );
        })}
      </section>

      <Link href="/goals" className="mx-[18px] mt-1.5 flex h-10 items-center justify-end text-xs font-bold text-muted hover:text-soft">
        {t.goalsPage.edit}
      </Link>

      <Link href="/exercises" className="mx-[18px] mt-1 flex min-h-[52px] items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 hover:border-line-2">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FF8A3D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 6c-2-1.5-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6 0-8 1.5zM12 6v14" /></svg>
        <span className="flex-1 text-sm font-bold">{t.flow.library.open}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9A9893" strokeWidth="2" strokeLinecap="round" aria-hidden className="ltr:rotate-180"><path d="m15 6-6 6 6 6" /></svg>
      </Link>

      {/* ── Attempt day ───────────────────────────────────────────── */}
      {open && openGoal && (
        <Link href={`/attempt/${openGoal.id}`}
          className="mx-[18px] mt-3 flex items-center gap-3 rounded-[14px] border border-gold-line bg-gold-bg px-3.5 py-3 hover:border-gold">
          <CupIcon className="float flex-none text-gold" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-extrabold">{h.attemptTitle(open.target, openGoal.exerciseName)}</div>
            <div className="text-xs text-gold-soft">{h.attemptIn(Math.max(0, daysUntil(open.scheduledDate, now)))}</div>
          </div>
          <span className="num text-xl text-gold">{Math.max(0, daysUntil(open.scheduledDate, now))}</span>
        </Link>
      )}
      {readyGoal && (
        <Link href={`/attempt/${readyGoal.id}`}
          className="mx-[18px] mt-3 flex items-center gap-3 rounded-[14px] border border-gold-line bg-gold-bg px-3.5 py-3 hover:border-gold">
          <CupIcon className="float flex-none text-gold" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-extrabold">{h.readyTitle(readyGoal.skillName ?? readyGoal.exerciseName)}</div>
            <div className="text-xs text-gold-soft">{h.readyBody(readyGoal.best ?? 0, readyGoal.target ?? 0)}</div>
          </div>
          <ForwardIcon className="text-gold" />
        </Link>
      )}

      {/* ── Training partner ──────────────────────────────────────── */}
      <Link href="/partner" className="mx-[18px] mt-2.5 flex min-h-11 items-center gap-2.5 px-0.5 py-1.5 text-[13px] text-muted hover:text-soft">
        {partner ? (
          <span className="flex size-7 flex-none items-center justify-center rounded-full bg-duo text-xs font-extrabold text-paper">
            {partner.other.username.charAt(0).toUpperCase()}
          </span>
        ) : (
          <span className="flex size-7 flex-none items-center justify-center rounded-full border border-dashed border-line-3 text-base">+</span>
        )}
        <span className="flex-1">
          {duo && partner ? h.partnerRow(partner.other.username, duo.them.done, duo.them.planned, duo.streak)
            : partner && !partner.iInvited ? h.partnerPending(partner.other.username)
            : partner ? t.partner.pendingOut(partner.other.username)
            : incoming ? t.partner2.incoming(incoming.inviterName)
            : h.partnerInvite}
        </span>
        <ForwardIcon className="text-muted" />
      </Link>
    </AppShell>
  );
}
