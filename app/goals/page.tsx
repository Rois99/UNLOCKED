import AppShell, { BackLink } from '@/components/app/AppShell';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { localName } from '@/lib/i18n/dictionaries';
import { loadGoals } from '@/lib/training/goals';
import { loadContent } from '@/lib/training/plan';
import { addGoal, moveGoal, removeGoal } from './actions';
import GoalStart from './GoalStart';
import { loadHistory } from '@/lib/training/history';
import { lastKnown, newer, startPoint } from '@/lib/training/startPoint';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

const card = 'mx-[18px] mt-3 rounded-[20px] border border-line bg-surface p-4';
const field = 'mt-1 h-11 w-full rounded-xl border border-line-2 bg-ink px-3 text-sm text-paper';

export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const gp = t.goalsPage;
  const gs = t.goalStart;

  const [goals, { stages, exById }, { data: tracks }, { data: trophies }, history, { data: given }] = await Promise.all([
    loadGoals(userId, locale),
    loadContent(),
    supabaseAdmin.from('goals').select('id, name, name_he').order('sort_order'),
    supabaseAdmin.from('skills').select('id, name, name_he, target_value, exercise_id').not('exercise_id', 'is', null).order('xp'),
    loadHistory(userId),
    // Numbers the user gave before (opening check, earlier goals), archived goals included.
    supabaseAdmin.from('user_goals').select('goal_id, baseline_value, baseline_at').eq('user_id', userId).not('baseline_value', 'is', null),
  ]);

  /** What the user last did on an exercise: workouts, or a number they gave. */
  const knownFor = (goalId: string, exerciseId: string) => {
    const sessions = history.flatMap((w) => w.exercises.filter((e) => e.exerciseId === exerciseId && e.sets.length > 0)
      .map((e) => ({ finishedAt: w.finishedAt, best: Math.max(...e.sets.map((x) => x.value)) })));
    const said = (given ?? []).filter((g) => g.goal_id === goalId && g.baseline_at)
      .map((g) => ({ value: g.baseline_value as number, at: g.baseline_at as string }))
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0] ?? null;
    return startPoint(newer(lastKnown(sessions), said));
  };

  const exName = (id: string) => { const ex = exById.get(id); return ex ? localName(ex, locale) : id; };
  const stageExercise = (goalId: string, n: number) => stages.find((s) => s.goal_id === goalId && s.stage === n)?.exercise_id;
  const free = (tracks ?? []).filter((tr) => !goals.some((g) => g.goalId === tr.id) && stages.some((s) => s.goal_id === tr.id));
  const error = e ? gp.errors[e] : null;

  return (
    <AppShell active="today" nav={t.nav}>
      <header className="px-[18px] pt-2.5">
        <BackLink href="/today">{gp.back}</BackLink>
        <h1 className="mt-1 text-4xl font-black leading-none">{gp.title}</h1>
        <p className="mt-2 text-[13px] leading-normal text-muted">{gp.body}</p>
      </header>

      {error && <p role="alert" className="mx-[18px] mt-3 rounded-xl border border-danger/40 px-3 py-2 text-[13px] text-danger">{error}</p>}

      <ol className="mx-[18px] mt-4 space-y-2">
        {goals.map((g, i) => {
          const ex = stageExercise(g.goalId, g.stage);
          return (
            <li key={g.id} className="rounded-2xl border border-line bg-surface p-3.5">
              <div className="flex items-start gap-3">
                <span className={`num flex size-8 flex-none items-center justify-center rounded-lg text-sm ${i === 0 ? 'bg-ember text-ink' : 'bg-raised text-soft'}`}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[15px] font-extrabold">{g.kind === 'trophy' && g.skillName ? g.skillName : `${g.target ?? ''} ${g.exerciseName}`}</span>
                    {i === 0 && <span className="flex-none rounded-md bg-ember-bg px-1.5 py-0.5 text-[11px] font-bold text-ember-2">{gp.primary}</span>}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-muted">{g.trackName}{ex && ` · ${gp.stageLine(g.stage, exName(ex))}`}</div>
                </div>
              </div>
              <div className="mt-2.5 flex gap-1.5">
                <form action={moveGoal.bind(null, g.id, 'up')}>
                  <button disabled={i === 0} aria-label={gp.up} className="h-10 w-12 rounded-lg border border-line-2 text-soft disabled:opacity-30">↑</button>
                </form>
                <form action={moveGoal.bind(null, g.id, 'down')}>
                  <button disabled={i === goals.length - 1} aria-label={gp.down} className="h-10 w-12 rounded-lg border border-line-2 text-soft disabled:opacity-30">↓</button>
                </form>
                <details className="ms-auto">
                  <summary className="flex h-10 cursor-pointer list-none items-center rounded-lg px-3 text-[13px] text-muted hover:text-danger">{gp.remove}</summary>
                  <form action={removeGoal.bind(null, g.id)} className="mt-1.5">
                    <p className="text-[11px] text-muted">{gp.removeNote}</p>
                    <button className="mt-1 h-9 w-full rounded-lg border border-danger/50 px-3 text-xs font-bold text-danger">{gp.remove}</button>
                  </form>
                </details>
              </div>
            </li>
          );
        })}
      </ol>

      {goals.length >= 4 ? (
        <p className="mx-[18px] mt-4 text-[13px] text-muted">{gp.full}</p>
      ) : free.length > 0 && (
        <section className={card}>
          <h2 className="text-base font-extrabold">{gp.add}</h2>
          <div className="mt-2 space-y-2">
            {free.map((tr) => {
              const track = stages.filter((s) => s.goal_id === tr.id).sort((a, b) => b.stage - a.stage);
              const trackTrophies = (trophies ?? []).filter((s) => exById.get(s.exercise_id!)?.goal_id === tr.id);
              // The opening question for one choice: a trophy asks about its own exercise, never a harder one.
              const startFor = (capStage: number) => {
                const capped = track.filter((s) => s.stage <= capStage);
                const top = capped[0];
                const start = knownFor(tr.id, top.exercise_id);
                const topName = exName(top.exercise_id);
                return {
                  topMin: top.target_min, suggest: start.suggest,
                  stages: capped.slice(1).map((s) => ({ stage: s.stage, label: gp.stageOpt(s.stage, exName(s.exercise_id), s.target_min) })),
                  text: {
                    count: gs.count(topName),
                    note: start.known && start.suggest !== null
                      ? (start.reduced && start.daysAgo !== null
                        ? gs.stale(start.known.value, topName, gs.ago(start.daysAgo), start.suggest)
                        : gs.recent(start.known.value, topName))
                      : null,
                    noteWarn: start.reduced,
                    hint: gs.countHint,
                    below: gs.below(top.target_min, topName),
                    startTop: gs.startTop(topName),
                  },
                };
              };
              const options = [
                ...trackTrophies.map((s) => ({
                  value: `trophy:${s.id}`, label: gp.trophy(localName(s, locale)), personal: false,
                  start: startFor(track.find((st) => st.exercise_id === s.exercise_id)?.stage ?? track[0].stage),
                })),
                { value: 'personal', label: gp.personal, personal: true, start: startFor(track[0].stage) },
              ];
              return (
                <details key={tr.id} className="rounded-xl border border-line-2">
                  <summary className="flex h-12 cursor-pointer list-none items-center justify-between px-3 text-sm font-bold">
                    {localName(tr, locale)}<span className="text-muted">+</span>
                  </summary>
                  <form action={addGoal} className="border-t border-line px-3 pb-3">
                    <input type="hidden" name="goal" value={tr.id} />
                    <GoalStart trackId={tr.id} options={options} field={field}
                      labels={{ kind: gp.kind, target: `${gp.target} (${gp.personal})` }} />
                    <button className="mt-3 h-11 w-full rounded-xl bg-ember text-sm font-black text-ink hover:bg-ember-2">{gp.save}</button>
                  </form>
                </details>
              );
            })}
          </div>
        </section>
      )}
    </AppShell>
  );
}
