/**
 * Extra workout after the day's workout: the options with what the week did,
 * and the short add-on itself. Server-only (service role).
 */
import { supabaseAdmin } from '@/lib/supabase-admin';
import { bestSets, isoDate, loadHistory } from '@/lib/training/history';
import { weekStart } from '@/lib/progress';
import { accessoryValue, plannedValue } from '@/lib/training/rules';
import { TABATA, planTabata } from '@/lib/training/styles';
import { loadExtraWeek, loadPrefs, loadTabataWeek } from '@/lib/training/prefs';
import { bodyWeight, estimateStrength } from '@/lib/training/loads';
import { cycleFor, dayFor, dayPatterns, patternOf, resolveSplit, type Pattern } from '@/lib/training/split';
import { loadWeekPlan } from '@/lib/training/history';
import { LEVEL_SIZE, rankExtras, setsByPattern, weightsPattern, type ExtraKind, type Level } from '@/lib/training/extra';
import {
  fits, insertExercise, lastPerformances, loadContent, loadFitContext, loadFor, openAccessories, tabataStage,
  type LoadCtx, type PlannedRow,
} from '@/lib/training/plan';
import type { Exercise, ProgressionStage, UserGoal } from '@/types';

async function context(userId: string, locationId?: string | null) {
  const [{ data: goals }, content, fit, history, prefs, tabataWeek, { data: profile }, extraIds, weekPlan] = await Promise.all([
    supabaseAdmin.from('user_goals').select('*').eq('user_id', userId).is('archived_at', null).order('priority'),
    loadContent(), loadFitContext(userId, locationId), loadHistory(userId), loadPrefs(userId), loadTabataWeek(userId),
    supabaseAdmin.from('profiles').select('weight_kg, height_m').eq('id', userId).maybeSingle(),
    loadExtraWeek(userId), loadWeekPlan(userId),
  ]);
  const active = (goals ?? []) as UserGoal[];
  const now = new Date();
  const since = weekStart(now).getTime();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const done = (from: number) => history.filter((w) => Date.parse(w.finishedAt) >= from).flatMap((w) => w.exercises.map((e) => ({
    muscle: content.exById.get(e.exerciseId)?.primary_muscle ?? '', sets: e.sets.length,
  })));
  const goalPattern = new Map<string, Pattern>();
  for (const s of content.stages) if (s.stage === 1) goalPattern.set(s.goal_id, patternOf(content.exById.get(s.exercise_id)?.primary_muscle));
  const goalPatterns = new Set(active.map((g) => goalPattern.get(g.goal_id) ?? 'core'));
  const weightsHere = content.v2 && [...content.exById.values()].some((e) => e.loaded && fits(e, fit.ctx));
  const lastDone = new Map<string, number>();
  for (const w of history) {
    for (const e of w.exercises) lastDone.set(e.exerciseId, Date.parse(w.finishedAt));
    for (const id of w.tabata ?? []) lastDone.set(id, Date.parse(w.finishedAt));
  }
  // The next regular workout's focus, the same way the planner finds it.
  const regular = history.filter((w) => Date.parse(w.finishedAt) >= since && !tabataWeek.ids.includes(w.id) && !extraIds.includes(w.id)).length;
  const split = resolveSplit(prefs.split, weekPlan.days.length || 3);
  const cycle = cycleFor(split, active.map((g) => ({ pattern: goalPattern.get(g.goal_id) ?? 'core', priority: g.priority })));
  const next = dayPatterns(dayFor(cycle, regular));
  return {
    next, active, content, fit, history, prefs, tabataWeek, profile, goalPattern, goalPatterns, weightsHere, lastDone,
    week: setsByPattern(done(since)), today: setsByPattern(done(todayStart)),
  };
}

/** The add-ons ranked for today, with this week's sets per pattern. */
export async function extraOptions(userId: string, locationId?: string | null) {
  const c = await context(userId, locationId);
  const options = rankExtras({
    week: c.week, today: c.today, goalPatterns: c.goalPatterns, bodyGoal: c.prefs.bodyGoal,
    tabataThisWeek: c.tabataWeek.count, weightsHere: c.weightsHere, next: c.next,
  }).filter((o) => o.kind !== 'tabata' || c.content.v2);
  return {
    options, week: c.week, today: c.today, v2: c.content.v2,
    next: c.next,
    weightsFor: c.weightsHere ? weightsPattern(c.week, c.today, c.goalPatterns, c.next) : null,
  };
}

const GYM_DEFAULT = { target_min: 8, target_max: 12, rest_seconds: 75 };

/** The add-on's exercises: least recently done first, one per muscle where possible. */
export async function planExtra(userId: string, kind: ExtraKind, level: Level, locationId?: string | null) {
  const c = await context(userId, locationId);
  const size = LEVEL_SIZE[level];

  if (kind === 'tabata') {
    const pool = c.content.pools
      .filter((p) => p.pool === 'tabata' && fits(c.content.exById.get(p.exercise_id)!, c.fit.ctx))
      .map((p) => ({ ...p, muscle: c.content.exById.get(p.exercise_id)!.primary_muscle }));
    const legs = c.prefs.bodyGoal === 'lose_weight' ? Math.ceil(size.tabataBlocks / 2) : 0;
    const rows: PlannedRow[] = planTabata(pool, size.tabataBlocks, legs, c.lastDone).map((p) => ({
      exercise: c.content.exById.get(p.exercise_id)!, goalId: null, role: 'tabata', sets: TABATA.rounds, planned: TABATA.work,
      stage: tabataStage(p.exercise_id),
    }));
    return { rows, locationId: c.fit.locationId, v2: c.content.v2 };
  }

  const pattern: Pattern = kind === 'weights' ? weightsPattern(c.week, c.today, c.goalPatterns, c.next) : kind;
  const onlyWeights = kind === 'weights';
  type Cand = { exercise: Exercise; goalId: string | null; sets: number; target_min: number; target_max: number; rest_seconds: number; scale: number | null; order: number };
  const cands = new Map<string, Cand>();
  const add = (x: Cand) => { if (!cands.has(x.exercise.id)) cands.set(x.exercise.id, x); };
  // Support work of the goals of this pattern (the user's stage, else the first).
  for (const [goalId, pat] of c.goalPattern) {
    if (pat !== pattern) continue;
    const stage = c.active.find((g) => g.goal_id === goalId)?.current_stage ?? 1;
    for (const a of openAccessories(goalId, stage, undefined, c.content.accessories, c.content.exById, c.fit.ctx)) {
      add({ exercise: c.content.exById.get(a.exercise_id)!, goalId: null, sets: a.sets, target_min: a.target_min, target_max: a.target_max, rest_seconds: a.rest_seconds, scale: null, order: a.sort_order });
    }
  }
  // Pools (core work, leg burners).
  for (const p of c.content.pools) {
    const ex = c.content.exById.get(p.exercise_id)!;
    if (p.pool === 'tabata' || patternOf(ex.primary_muscle) !== pattern || !fits(ex, c.fit.ctx)) continue;
    add({ exercise: ex, goalId: null, sets: p.sets, target_min: p.target_min, target_max: p.target_max, rest_seconds: p.rest_seconds, scale: null, order: 100 + p.sort_order });
  }
  // Weights of this pattern at this place.
  for (const ex of c.content.exById.values()) {
    if (!ex.loaded || patternOf(ex.primary_muscle) !== pattern || !fits(ex, c.fit.ctx)) continue;
    add({ exercise: ex, goalId: null, sets: 3, ...GYM_DEFAULT, scale: null, order: 200 });
  }
  let list = [...cands.values()].filter((x) => (onlyWeights ? x.exercise.loaded : true));
  // Not what today's workout already did.
  const doneToday = new Set(c.history.filter((w) => w.scheduledDate === isoDate(new Date())).flatMap((w) => w.exercises.map((e) => e.exerciseId)));
  list = list.filter((x) => !doneToday.has(x.exercise.id));
  list.sort((a, b) => (c.lastDone.get(a.exercise.id) ?? -1) - (c.lastDone.get(b.exercise.id) ?? -1) || a.order - b.order);
  // One per primary muscle first, then the rest.
  const picked: Cand[] = [];
  for (const x of list) if (picked.length < size.exercises && !picked.some((p) => p.exercise.primary_muscle === x.exercise.primary_muscle)) picked.push(x);
  for (const x of list) if (picked.length < size.exercises && !picked.includes(x)) picked.push(x);

  const lasts = await lastPerformances(userId, picked.map((p) => p.exercise.id), undefined, c.content.v2);
  const body = bodyWeight(c.profile?.weight_kg == null ? null : Number(c.profile.weight_kg), c.profile?.height_m == null ? null : Number(c.profile.height_m));
  const loadCtx: LoadCtx = { v2: c.content.v2, strength: estimateStrength(body.kg, new Map(bestSets(c.history))), inventory: c.fit.inventory };
  const rows: PlannedRow[] = picked.map((x) => {
    const last = lasts.get(x.exercise.id) ?? null;
    const feltEasy = Boolean(last && (last.feedback === 'easy' || last.workoutFeedback === 'easy'));
    const planned = last
      ? plannedValue({ last: Math.max(...last.values), feltEasy, baseline: null, stage: x, isTop: false })
      : accessoryValue({ last: null, feltEasy: false, mainPlanned: null, scale: null, range: x });
    const sets = level === 'easy' ? Math.min(x.sets, size.sets) : Math.max(Math.min(x.sets, size.sets), size.sets);
    const stage: ProgressionStage = {
      goal_id: '', stage: 0, exercise_id: x.exercise.id, sets, target_min: x.target_min, target_max: x.target_max,
      rest_seconds: x.rest_seconds, advance_rule: null, regress_rule: null, notes: null,
    };
    return { exercise: x.exercise, goalId: null, stage, planned, sets, role: 'extra' as const, ...loadFor(x.exercise, last, stage, loadCtx) };
  });
  return { rows, locationId: c.fit.locationId, v2: c.content.v2, pattern };
}

/** Creates the add-on as its own workout. It does not use a training day. */
export async function createExtraWorkout(userId: string, kind: ExtraKind, level: Level, explanation: string, locationId?: string | null) {
  const plan = await planExtra(userId, kind, level, locationId);
  if (plan.rows.length === 0) return null;
  const base = {
    user_id: userId, scheduled_date: isoDate(new Date()), status: 'in_progress', started_at: new Date().toISOString(),
    location_id: plan.locationId, generator: 'rules', explanation,
  };
  const kindCol = kind === 'tabata' ? 'tabata' : 'extra';
  let { data: workout, error } = await supabaseAdmin.from('workouts')
    .insert({ ...base, ...(plan.v2 ? { kind: kindCol, style: `extra:${kind}` } : {}) }).select('id').single();
  // Before the extra-workouts migration 'extra' is not an allowed kind: a regular one.
  if (error && plan.v2) ({ data: workout, error } = await supabaseAdmin.from('workouts').insert({ ...base, kind: 'regular', style: `extra:${kind}` }).select('id').single());
  if (error || !workout) throw new Error(error?.message ?? 'Could not create workout');
  await Promise.all(plan.rows.map((r, i) => insertExercise(workout!.id, (i + 1) * 10, r.exercise.id, r.goalId, { ...r.stage, sets: r.sets }, r.planned, undefined, r.role, r.weight ?? null)));
  return workout.id as string;
}
