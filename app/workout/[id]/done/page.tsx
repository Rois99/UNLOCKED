import { notFound, redirect } from 'next/navigation';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { localName } from '@/lib/i18n/dictionaries';
import { bestSets, loadHistory, loadPlannedWeeks, loadWeekPlan, toFinished } from '@/lib/training/history';
import { loadPeriod } from '@/lib/training/period';
import { buildSeries, weeklySummary } from '@/lib/progress';
import { loadGoals } from '@/lib/training/goals';
import { daysUntil, loadAttempts } from '@/lib/training/attempts';
import { loadPartnership } from '@/lib/social/partner';
import { CheckIcon, FlameTallIcon } from '@/components/ui/icons';
import FeedbackForm from './FeedbackForm';
import Celebrate from '@/components/fx/Celebrate';
import CountUp from '@/components/fx/CountUp';
import EarnedToast from '@/components/fx/EarnedToast';
import { loadCoins } from '@/lib/coins/coins';
import { shouldAskImprovement } from '@/lib/training/rules';
import { answerImprovementAsk } from '@/app/workout/actions';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

type Row = {
  id: string; exercise_id: string; status: string; role?: string | null;
  exercises: { name: string; name_he: string | null } | null;
  workout_sets: { actual_value: number | null }[];
};

export default async function WorkoutDonePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await requireUserId();

  const { data: workout } = await supabaseAdmin.from('workouts').select('*').eq('id', id).eq('user_id', userId).maybeSingle();
  if (!workout) notFound();
  if (workout.status === 'in_progress') redirect(`/workout/${id}`);

  const { locale, t } = await getI18n();
  const td = t.donePage, dn = t.done;

  const [{ data }, history, plan, goals, attempts, partner, { data: consents }, period, plannedWeeks] = await Promise.all([
    supabaseAdmin
      .from('workout_exercises')
      .select('*, exercises(name, name_he), workout_sets(actual_value)')
      .eq('workout_id', id)
      .order('position'),
    loadHistory(userId),
    loadWeekPlan(userId),
    loadGoals(userId, locale),
    loadAttempts(userId),
    loadPartnership(userId),
    supabaseAdmin.from('consents').select('improvement_consent_at, improvement_consent_revoked_at, improvement_asks').eq('user_id', userId).maybeSingle(),
    loadPeriod(userId),
    loadPlannedWeeks(userId),
  ]);
  const coins = await loadCoins(userId);
  const earned = coins.fresh.reduce((n, a) => n + a.amount, 0);
  const consented = !!consents?.improvement_consent_at && !consents.improvement_consent_revoked_at;
  const askImprove = shouldAskImprovement(history.length, consents?.improvement_asks ?? 0, consented);
  const rows = ((data ?? []) as unknown as Row[]).filter((r) => r.status !== 'swapped');
  const done = rows.filter((r) => r.status === 'done');
  const minutes = workout.started_at && workout.finished_at
    ? Math.max(1, Math.round((Date.parse(workout.finished_at) - Date.parse(workout.started_at)) / 60000))
    : 0;
  const setCount = done.reduce((n, r) => n + r.workout_sets.filter((s) => s.actual_value !== null).length, 0);

  // A personal best: today's best set beats every earlier workout's best.
  const before = bestSets(history, id);
  const prs = done.filter((r) => r.role !== 'tabata').flatMap((r) => {
    const today = Math.max(0, ...r.workout_sets.map((s) => s.actual_value ?? 0));
    const prev  = before.get(r.exercise_id);
    return prev !== undefined && today > prev ? [{ exerciseId: r.exercise_id, name: localName(r.exercises, locale), value: today, diff: today - prev }] : [];
  });
  // Headline the goal exercise when it improved, else the biggest jump.
  const goalExercises = goals.map((g) => g.exerciseId);
  const ranked = [...prs].sort((a, b) =>
    (goalExercises.indexOf(a.exerciseId) === -1 ? 99 : goalExercises.indexOf(a.exerciseId))
    - (goalExercises.indexOf(b.exerciseId) === -1 ? 99 : goalExercises.indexOf(b.exerciseId))
    || b.diff - a.diff);
  const [headline, ...otherPrs] = ranked;

  // Primary goal bar, with the attempt target marked in gold.
  const goal = goals.find((g) => g.target !== null && g.exerciseId !== null);
  const attempt = goal ? attempts.find((a) => a.userGoalId === goal.id && a.status === 'scheduled') : undefined;

  const finished = toFinished(history);
  const week = weeklySummary(finished, buildSeries(finished), plannedWeeks, new Date(), period.frozen);
  const planned = plan.days.length;
  const leftThisWeek = Math.max(0, planned - week.thisWeek.workouts);

  return (
    <div className="min-h-dvh bg-ink">
      <main className="stagger relative mx-auto max-w-[480px] pb-[calc(110px+env(safe-area-inset-bottom))]">
        <section className="relative px-[18px] pt-[34px] text-center">
          <Celebrate sound={headline ? 'best' : 'finish'} count={headline ? 44 : 28} />
          {headline ? (
            <>
              <svg className="pop mx-auto block" width="92" height="92" viewBox="0 0 92 92" aria-hidden>
                <g stroke="#E2B55A" strokeWidth="3" strokeLinecap="round" opacity=".55"><path d="M46 4v10M46 78v10M4 46h10M78 46h10M16 16l7 7M69 69l7 7M76 16l-7 7M23 69l-7 7" /></g>
                <circle cx="46" cy="46" r="24" fill="#E2B55A" />
                <path d="m46 32 4.2 8.6 9.4 1.2-6.9 6.5 1.8 9.4L46 53.2l-8.5 4.5 1.8-9.4-6.9-6.5 9.4-1.2z" fill="#0E0F11" />
              </svg>
              <div className={`mt-2.5 font-extrabold tracking-[.06em] text-gold ${otherPrs.length > 0 ? 'text-xl' : 'text-sm'}`}>
                {otherPrs.length > 0 ? dn.newPrs(prs.length) : dn.newPr}
              </div>
              <CountUp value={headline.value} className="num mt-1 block text-[72px] leading-none" />
              <h1 className="mt-1 text-base font-bold">{dn.prLine(headline.name, headline.diff)}</h1>
              {otherPrs.length > 0 && (
                <ul className="mt-4 grid gap-2">
                  {otherPrs.map((p) => (
                    <li key={p.exerciseId} className="pop flex items-center gap-3 rounded-2xl border border-gold/40 bg-surface px-3.5 py-2.5 text-start">
                      <span className="num text-[32px] leading-none text-gold">{p.value}</span>
                      <span className="flex-1 text-sm font-bold">{p.name}</span>
                      <span dir="ltr" className="text-xs font-bold text-gold-soft">{dn.morePr(p.diff)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <div className="pop mx-auto flex size-[92px] items-center justify-center rounded-full bg-ember text-ink">
                <CheckIcon size={44} width={3} />
              </div>
              <h1 className="mt-4 text-[28px] font-black leading-tight">{dn.savedTitle}</h1>
              <div className="mt-1 text-sm text-muted">{dn.savedLine(done.length, rows.length)}</div>
            </>
          )}
        </section>

        {goal && goal.target && (
          <section className="mx-[18px] mt-[22px] rounded-2xl border border-line bg-surface p-3.5">
            <GoalBar goal={goal} attemptTarget={attempt?.target ?? null} labels={dn} />
            {attempt && (
              <div className="mt-2 text-xs text-gold-soft">{dn.attemptMark(attempt.target, Math.max(0, daysUntil(attempt.scheduledDate)))}</div>
            )}
          </section>
        )}

        {planned > 0 && (
          <section className="mx-[18px] mt-2.5 flex items-center gap-3 rounded-2xl border border-ember-line bg-ember-bg p-3.5">
            <FlameTallIcon className="flex-none text-ember" />
            <div className="flex-1">
              <div className="text-[15px] font-extrabold">{dn.weekCard(week.thisWeek.workouts, planned)}</div>
              <div className="text-xs text-ember-soft">
                {leftThisWeek > 0 ? dn.weekMore(leftThisWeek, week.streak + 1) : dn.weekDone(Math.max(1, week.streak))}
              </div>
            </div>
          </section>
        )}

        {earned > 0 && (
          <div className="mx-[18px] mt-2.5"><EarnedToast amount={earned} label={t.coins.earned(earned)} why={t.coins.earnedWhy} /></div>
        )}

        <section className="mx-[18px] mt-2.5 grid grid-cols-3 gap-2 text-center">
          <Stat value={minutes} label={dn.minutes} />
          <Stat value={setCount} label={dn.sets} />
          <Stat value={prs.length} label={dn.prs} />
        </section>

        {askImprove && (
          <section className="mx-[18px] mt-3 rounded-2xl border border-line-2 bg-surface p-4">
            <h2 className="text-sm font-extrabold">{t.improveAsk.title}</h2>
            <p className="mt-1 text-xs leading-normal text-muted">{t.improveAsk.body}</p>
            <div className="mt-3 flex gap-2">
              <form action={answerImprovementAsk.bind(null, id, true)} className="flex-1">
                <button className="h-11 w-full rounded-xl bg-paper text-sm font-extrabold text-ink">{t.improveAsk.yes}</button>
              </form>
              <form action={answerImprovementAsk.bind(null, id, false)} className="flex-1">
                <button className="h-11 w-full rounded-xl border border-line-2 text-sm text-soft">{t.improveAsk.no}</button>
              </form>
            </div>
          </section>
        )}

        <FeedbackForm
          workoutId={id}
          exercises={done.map((r) => ({ id: r.id, name: localName(r.exercises, locale) }))}
          locale={locale}
          finishLabel={partner?.status === 'active' ? dn.finishPartner(partner.other.username) : td.finish}
        />
      </main>
    </div>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-xl bg-surface p-2.5">
      <CountUp value={value} className="num block text-lg" />
      <div className="text-[11px] text-muted">{label}</div>
    </div>
  );
}

function GoalBar({ goal, attemptTarget, labels }: {
  goal: { target: number | null; best: number | null; exerciseName: string };
  attemptTarget: number | null;
  labels: { goal: (t: number, ex: string) => string; left: (n: number) => string };
}) {
  const target = goal.target ?? 1, best = goal.best ?? 0;
  const pct = Math.min(100, (best / target) * 100);
  const mark = attemptTarget ? Math.min(100, (attemptTarget / target) * 100) : null;
  return (
    <>
      <div className="flex justify-between text-[13px]">
        <span className="font-extrabold">{labels.goal(target, goal.exerciseName)}</span>
        <span className="text-muted">{labels.left(Math.max(0, target - best))}</span>
      </div>
      <div className="relative mt-2 h-2 rounded-lg bg-line-2">
        <div className="grow-x h-full rounded-lg bg-paper" style={{ width: `${pct}%` }} />
        {mark !== null && <div className="absolute -top-1 h-4 w-[3px] rounded-sm bg-gold" style={{ insetInlineStart: `calc(${mark}% - 1.5px)` }} />}
      </div>
    </>
  );
}
