import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { INVITE_COOKIE, readInvite } from '@/lib/social/invites';
import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import { CheckIcon, CupIcon, EmberCoinIcon, FlameIcon, ForwardIcon } from '@/components/ui/icons';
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
import { cancelWorkout, startWorkout } from '@/app/workout/actions';
import { estimateMinutes } from '@/lib/training/styles';
import { loadPlaces, todaysLocation } from '@/lib/training/location';
import { pickPlace } from './actions';
import ExerciseDemo from '@/components/exercise/ExerciseDemo';
import SlideToStart from '@/components/today/SlideToStart';
import { demoFor } from '@/lib/exercises/demos';
import { EXERCISE_NAMES } from '@/lib/exercises/names';
import { todaysVariant } from '@/lib/training/prefs';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

export default async function TodayPage() {
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const h = t.home;
  const tc = t.todayCard;

  const coinsLoad = loadCoins(userId);   // starts now, awaited with the partner below
  const [, locationId, variant] = await Promise.all([closeStaleWorkouts(userId), todaysLocation(userId), todaysVariant()]);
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
      planWorkout(userId, t.planTexts, (ex) => localName(ex, locale), { locationId, variant, styleTexts: t.styles.plan }),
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

  // What today's finished workouts did: sets logged, and a new best on any exercise.
  const todays    = history.filter((w) => Date.parse(w.finishedAt) >= todayStart);
  const setsToday = todays.reduce((n, w) => n + w.exercises.reduce((m, e) => m + e.sets.length, 0), 0);
  const bestBefore = new Map<string, number>();
  for (const w of history) {
    if (Date.parse(w.finishedAt) >= todayStart) continue;
    for (const e of w.exercises) for (const st of e.sets) bestBefore.set(e.exerciseId, Math.max(bestBefore.get(e.exerciseId) ?? 0, st.value));
  }
  const recordId = todays.flatMap((w) => w.exercises).find((e) => {
    const before = bestBefore.get(e.exerciseId);
    return before !== undefined && e.sets.some((st) => st.value > before);
  })?.exerciseId;
  const recordToday = recordId ? (EXERCISE_NAMES[recordId]?.[locale] ?? null) : null;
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
  // The workout's own length (a merged one runs longer than the session setting).
  const minutes = preview.rows.length > 0 ? estimateMinutes(preview.rows.map((r) => ({
    sets: r.sets, planned: r.planned, rest: r.stage.rest_seconds, measure: r.exercise.measure_type, tabata: r.role === 'tabata',
  }))) : plan.minutes;
  const label = openWorkout || isTrainingDay
    ? h.todaysWorkout(minutes)
    : nextDay !== undefined ? h.nextWorkout(t.weekdays[nextDay], minutes) : h.extraWorkout(minutes);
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
      <Link href="/week" className="mx-[18px] mt-4 block rounded-2xl border border-line bg-surface p-3.5 hover:border-line-2">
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
        <div className="mt-2 flex items-center justify-end gap-1 text-xs font-bold text-muted">{t.week.manage}<ForwardIcon size={13} /></div>
      </Link>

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
      {doneToday ? (
        <section className="fade-up relative mx-[18px] mt-3 overflow-hidden rounded-[22px] border border-line bg-[#16171A] p-4">
          <div className="flex items-center gap-3.5">
            <div className="relative size-[92px] flex-none">
              <svg width="92" height="92" viewBox="0 0 92 92" aria-hidden className="rays-spin absolute inset-0">
                <g stroke="#E2B55A" strokeWidth="2.5" strokeLinecap="round" opacity=".55"><path d="M46 2v8M46 82v8M2 46h8M82 46h8M15 15l6 6M71 71l6 6M77 15l-6 6M21 71l-6 6" /></g>
              </svg>
              <span className="pop absolute inset-3.5 flex items-center justify-center rounded-full bg-[#E2B55A] text-ink"><CheckIcon size={30} /></span>
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#E2B55A]">{tc.doneKick}</div>
              <h2 className="mt-0.5 text-[22px] font-black leading-[1.15]">{tc.doneTitle}</h2>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {planned > 0 && (
              <span className="chip-in inline-flex h-7 items-center gap-[5px] rounded-[14px] border border-[#5A2E0E] bg-[#2A1608] px-2.5 text-xs font-extrabold text-[#FF8A3D]" style={{ animationDelay: '.3s' }}>
                <FlameIcon size={13} className="text-ember" />{tc.chipWeek(doneCount, planned)}
              </span>
            )}
            {recordToday && (
              <span className="chip-in inline-flex h-7 items-center gap-[5px] rounded-[14px] border border-[#5C4A22] bg-[#1C1810] px-2.5 text-xs font-extrabold text-[#E2B55A]" style={{ animationDelay: '.45s' }}>
                <CupIcon size={13} />{tc.chipRecord(recordToday)}
              </span>
            )}
            {setsToday > 0 && (
              <span className="chip-in inline-flex h-7 items-center rounded-[14px] border border-[#2C2D32] bg-[#1E1F23] px-2.5 text-xs font-bold text-soft" style={{ animationDelay: '.6s' }}>
                {tc.chipSets(setsToday)}
              </span>
            )}
          </div>
          <Link href="/today/extra" className="press mt-3.5 flex h-[50px] w-full items-center justify-center rounded-2xl border-[1.5px] border-[#3A3B40] text-[15px] font-extrabold text-paper hover:border-line-3">
            {tc.extra}
          </Link>
          <Link href="/today/plan" className="mt-1.5 flex h-10 items-center justify-center text-[13px] font-bold text-muted hover:text-soft">
            {t.styles.preview.open}
          </Link>
        </section>
      ) : (
        <section className="fade-up relative mx-[18px] mt-3 overflow-hidden rounded-[22px] border border-[#3A2414] bg-[#16171A] p-4">
          <div aria-hidden className="glow-card pointer-events-none absolute -top-20 end-[-40px] h-[220px] w-[260px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(255,107,26,.22), rgba(255,107,26,0) 70%)' }} />
          <div className="relative">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-extrabold text-[#FF8A3D]">{label}</span>
              {place && <span className="truncate text-xs text-[#9A9893]">{place}</span>}
            </div>
            {preview.rows.length > 0 || openWorkout ? (
              <h2 className="mt-1.5 text-2xl font-black leading-[1.15]">{title}</h2>
            ) : (
              <p className="mt-1.5 text-sm text-muted">{h.nothingFits}</p>
            )}
            {(preview.rows.length > 0 || openWorkout) && (
              <div className="mt-2.5 flex gap-2">
                {preview.rows.slice(0, 3).map((r) => (
                  <Link key={r.exercise.id} href={`/exercises/${r.exercise.id}`} className="size-[52px] flex-none overflow-hidden rounded-[14px] bg-[#1C1D21]">
                    <ExerciseDemo demo={demoFor(r.exercise.id, { primary: r.exercise.primary_muscle, measure: r.exercise.measure_type })}
                      label={tc.demo(localName(r.exercise, locale))} size="sm" className="size-[52px]" />
                  </Link>
                ))}
                <p className="flex flex-1 flex-col justify-center ps-1 text-xs leading-[1.4] text-soft">
                  {openWorkout ? h.openNote : <span><b className="text-paper">{h.whatChanged}</b> {preview.explanation}</span>}
                </p>
              </div>
            )}
            {!openWorkout && (preview.rows.length > 0 || preview.v2) && (
              <Link href="/today/plan" className="mt-3 flex min-h-11 items-center gap-2 rounded-xl border border-line-2 bg-ink/40 px-3 text-[13px] font-bold hover:border-line-3">
                <span className="rounded-md bg-raised px-1.5 py-0.5 text-[11px] text-soft">{t.styles.names[preview.variant]}</span>
                <span className="flex-1 truncate text-soft">{t.styles.preview.open}</span>
                {preview.tabataAvailable && preview.variant !== 'tabata' && (
                  <span className="flex-none rounded-md bg-gold px-1.5 py-0.5 text-[10px] font-black text-ink">{t.styles.names.tabata} · {t.styles.recommended}</span>
                )}
                <ForwardIcon className="flex-none text-muted" />
              </Link>
            )}
            {(openWorkout || preview.rows.length > 0) && (
              <SlideToStart action={startWorkout} label={openWorkout ? tc.slideResume : tc.slide} opened={tc.opened} aria={tc.slideAria}
                hidden={openWorkout ? undefined : { variant: preview.variant }} />
            )}
          </div>
          {openWorkout && (
            <form action={cancelWorkout.bind(null, openWorkout.id)} className="relative mt-2 flex justify-center">
              <button type="submit" className="h-10 rounded-xl px-3 text-[13px] font-bold text-muted hover:bg-raised hover:text-soft">{t.runner.cancelWorkout}</button>
            </form>
          )}
          {!openWorkout && (preview.rows.length > 1 || isTrainingDay) && (
            <div className="relative mt-2 flex items-center justify-center gap-1 text-[13px] font-bold text-muted">
              {preview.rows.length > 1 && (
                <form action={startWorkout}>
                  <input type="hidden" name="short" value="1" />
                  <input type="hidden" name="variant" value={preview.variant} />
                  <button type="submit" className="h-10 rounded-xl px-3 hover:bg-raised hover:text-soft">{t.today2.short}</button>
                </form>
              )}
              {preview.rows.length > 1 && isTrainingDay && <span aria-hidden>·</span>}
              {isTrainingDay && <Link href="/week" className="flex h-10 items-center rounded-xl px-3 hover:bg-raised hover:text-soft">{t.today2.move}</Link>}
            </div>
          )}
          {!openWorkout && places.length > 0 && (
            <div className="relative mt-1.5 border-t border-line pt-2.5">
              <p className="text-xs text-muted">{t.today2.where}</p>
              {/* One tap per place: the plan follows that place's equipment for the rest of today. */}
              <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-0.5">
                {places.map((p) => {
                  const on = p.id === location?.id;
                  return (
                    <form key={p.id} action={pickPlace} className="flex-none">
                      <input type="hidden" name="place" value={p.id} />
                      <button data-sound="select" type="submit" aria-pressed={on} disabled={on}
                        className={`press h-9 rounded-full border px-3.5 text-[13px] font-bold ${on ? 'border-ember bg-ember-bg text-paper' : 'border-line-2 text-soft hover:border-line-3'}`}>
                        {p.name}
                      </button>
                    </form>
                  );
                })}
                <Link href="/settings#places" className="flex h-9 flex-none items-center rounded-full border border-dashed border-line-2 px-3.5 text-[13px] font-bold text-muted hover:border-line-3">
                  {t.today2.addPlace}
                </Link>
              </div>
            </div>
          )}
        </section>
      )}

      {preview.prefsReady && !preview.bodyGoal && !doneToday && (
        <Link href="/style" className="mx-[18px] mt-2.5 flex items-center gap-3 rounded-[14px] border border-line-2 bg-surface px-3.5 py-3 hover:border-line-3">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-extrabold">{t.styles.prompt.title}</div>
            <div className="text-xs text-muted">{t.styles.prompt.body}</div>
          </div>
          <ForwardIcon className="text-muted" />
        </Link>
      )}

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
