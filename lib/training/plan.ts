/**
 * Rule-based workout planning and stage progression.
 *
 * This is the fallback generator from the decisions doc: it only uses the
 * framework content (goals → progression stages → exercises) and the user's
 * own logged sets. The AI generator will sit behind the same entry points.
 *
 * Server-only: uses the service-role client and must be called after the
 * caller has verified which user it is acting for.
 */
import { cache } from 'react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isoDate, loadHistory, loadWeekPlan } from '@/lib/training/history';
import { daysUntil, loadAttempts } from '@/lib/training/attempts';
import { weekStart } from '@/lib/progress';
import {
  LONG_BREAK_DAYS, SHORT_MAX_EXERCISES, accessoryBudget, accessoryValue, daysSince, pickAccessories, goalsForToday, nextStage, plannedSets, plannedValue, restedMuscles, shortSets,
} from '@/lib/training/rules';
import { aiEnabled, generateAiPlan } from '@/lib/training/generator/ai';
import type { BodyArea, Exercise, ExerciseRole, Feedback, GoalAccessory, ProgressionStage, UserGoal } from '@/types';

export type FitContext = { equipment: string[] | null; frozen: BodyArea[] };

/** An exercise fits when its equipment is available and none of its body areas is frozen. */
export function fits(ex: Pick<Exercise, 'equipment' | 'body_areas'>, ctx: FitContext): boolean {
  const equipmentOk = ctx.equipment === null || ex.equipment.every((e) => ctx.equipment!.includes(e));
  const areasOk     = !ex.body_areas.some((a) => ctx.frozen.includes(a));
  return equipmentOk && areasOk;
}

export async function loadFitContext(userId: string, locationId?: string | null) {
  const locQuery = supabaseAdmin.from('training_locations').select('id, equipment').eq('user_id', userId);
  const [{ data: loc }, { data: frozen }] = await Promise.all([
    locationId ? locQuery.eq('id', locationId).maybeSingle() : locQuery.eq('is_default', true).maybeSingle(),
    supabaseAdmin.from('frozen_areas').select('area').eq('user_id', userId).is('released_at', null),
  ]);
  return {
    locationId: (loc?.id as string | undefined) ?? null,
    ctx: {
      equipment: (loc?.equipment as string[] | undefined) ?? null,
      frozen:    (frozen ?? []).map((f) => f.area as BodyArea),
    } satisfies FitContext,
  };
}

/** Goals' stages and every exercise. Small static tables; read once per request. */
export const loadContent = cache(async () => {
  const [{ data: stages }, { data: exercises }, { data: accessories }] = await Promise.all([
    supabaseAdmin.from('progression_stages').select('*'),
    supabaseAdmin.from('exercises').select('*'),
    // Empty (error) before the accessories migration has run: workouts are then main exercises only.
    supabaseAdmin.from('goal_accessories').select('*'),
  ]);
  const exById = new Map((exercises ?? []).map((e) => [e.id as string, e as Exercise]));
  return {
    stages: (stages ?? []) as ProgressionStage[], exById,
    accessories: ((accessories ?? []) as GoalAccessory[]).map((a) => ({ ...a, scale: a.scale === null ? null : Number(a.scale) })),
  };
});

/**
 * Accessories of a goal open to the user now (stage, today's main value,
 * equipment, frozen areas). mainPlanned undefined skips the main-value gates.
 */
export function openAccessories(
  goalId: string, stage: number, mainPlanned: number | null | undefined,
  accessories: GoalAccessory[], exById: Map<string, Exercise>, ctx: FitContext,
) {
  return accessories.filter((a) => {
    const ex = exById.get(a.exercise_id);
    return a.goal_id === goalId && ex && fits(ex, ctx)
      && stage >= a.min_stage && (a.max_stage === null || stage <= a.max_stage)
      && (mainPlanned === undefined || a.min_main === null || (mainPlanned ?? 0) >= a.min_main)
      && (mainPlanned === undefined || a.max_main === null || mainPlanned === null || mainPlanned < a.max_main);
  });
}

type LastPerformance = {
  values: number[]; feedback: Feedback | null; workoutFeedback: Feedback | null;
  finishedAt: string;
  /** How many of the most recent sessions in a row (up to 2) felt hard. */
  hardInARow: number;
};

/**
 * Most recent finished performance of each exercise by this user (excluding
 * one workout), in a single query. Looks back one year.
 */
export async function lastPerformances(
  userId: string, exerciseIds: string[], excludeWorkoutId?: string,
): Promise<Map<string, LastPerformance>> {
  const result = new Map<string, LastPerformance>();
  const ids = [...new Set(exerciseIds)];
  if (ids.length === 0) return result;

  const since = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
  const { data } = await supabaseAdmin
    .from('workout_exercises')
    .select('exercise_id, feedback, workout_id, workouts!inner(user_id, status, finished_at, feedback), workout_sets(set_number, actual_value)')
    .in('exercise_id', ids)
    .eq('status', 'done')
    .eq('workouts.user_id', userId)
    .in('workouts.status', ['completed', 'partial'])
    .gte('workouts.finished_at', since);

  type Row = {
    exercise_id: string;
    workout_id: string;
    feedback: Feedback | null;
    workouts: { finished_at: string | null; feedback: Feedback | null };
    workout_sets: { set_number: number; actual_value: number | null }[];
  };
  const rows = ((data ?? []) as unknown as Row[])
    .filter((r) => r.workout_id !== excludeWorkoutId && r.workouts?.finished_at)
    .sort((a, b) => (b.workouts.finished_at! > a.workouts.finished_at! ? 1 : -1));   // newest first

  const seen = new Map<string, number>();   // sessions looked at per exercise
  const hard = (r: Row) => r.feedback === 'hard' || r.workouts.feedback === 'hard';
  for (const r of rows) {
    const n = seen.get(r.exercise_id) ?? 0;
    if (n >= 2) continue;
    const values = [...r.workout_sets]
      .sort((a, b) => a.set_number - b.set_number)
      .map((s) => s.actual_value)
      .filter((v): v is number => v !== null);
    if (values.length === 0) continue;
    seen.set(r.exercise_id, n + 1);
    if (n === 0) {
      result.set(r.exercise_id, { values, feedback: r.feedback, workoutFeedback: r.workouts.feedback, finishedAt: r.workouts.finished_at!, hardInARow: hard(r) ? 1 : 0 });
    } else {
      const last = result.get(r.exercise_id)!;
      if (last.hardInARow === 1 && hard(r)) last.hardInARow = 2;
    }
  }
  return result;
}

/** Most recent finished performance of one exercise (see lastPerformances). */
export async function lastPerformance(userId: string, exerciseId: string, excludeWorkoutId?: string): Promise<LastPerformance | null> {
  return (await lastPerformances(userId, [exerciseId], excludeWorkoutId)).get(exerciseId) ?? null;
}

/** The stage to train for a goal: its current stage, or the nearest easier one that fits. */
export function pickStage(goal: Pick<UserGoal, 'goal_id' | 'current_stage'>, stages: ProgressionStage[], exById: Map<string, Exercise>, ctx: FitContext) {
  const track = stages.filter((s) => s.goal_id === goal.goal_id && s.stage <= goal.current_stage).sort((a, b) => b.stage - a.stage);
  for (const s of track) {
    const ex = exById.get(s.exercise_id);
    if (ex && fits(ex, ctx)) return { stage: s, exercise: ex, lowered: s.stage < goal.current_stage };
  }
  return null;
}

export type PlanTexts = {
  first:       string;
  keep:        string;
  easier:      (exercise: string) => string;
  lowerStage:  (exercise: string) => string;
  rested:      (exercise: string) => string;
  fewerSets:   (exercise: string) => string;
  welcomeBack: string;
  short:       string;
  rotation:    (goals: string) => string;
};

export type PlannedRow = { exercise: Exercise; goalId: string; stage: ProgressionStage; planned: number; sets: number; role: ExerciseRole };

export type PlanOptions = {
  /** The short version: fewer exercises, one set less each. */
  short?: boolean;
  /** Train at this place instead of the default one. */
  locationId?: string | null;
  /** Language of the AI explanation line. */
  language?: 'he' | 'en';
};

/**
 * What today's workout would be, without saving anything. Today shows this
 * as a preview; createWorkout saves the same plan.
 *
 *  1. Which goals: the primary goal in most workouts, the others spread over
 *     the week by the "goal frequency" sheet (rules.goalsForToday).
 *  2. Goals whose muscles rest before an attempt day are left out.
 *  3. Each goal gets its stage exercise; the planned value per set builds on
 *     the last performance (+1 when it felt easy), clamped to the stage
 *     range, with one set less after two hard sessions in a row.
 *  4. After a long break everything starts at the bottom of the stage range.
 */
export async function planWorkout(userId: string, texts: PlanTexts, exName: (ex: Exercise) => string, opts: PlanOptions = {}) {
  const [{ data: goals }, content, fit, history, week, attempts] = await Promise.all([
    supabaseAdmin.from('user_goals').select('*').eq('user_id', userId).is('archived_at', null).order('priority'),
    loadContent(),
    loadFitContext(userId, opts.locationId),
    loadHistory(userId),
    loadWeekPlan(userId),
    loadAttempts(userId),
  ]);
  const active = (goals ?? []) as UserGoal[];
  const now = new Date();

  // 1. Goals for today.
  const since = weekStart(now).getTime();
  const doneThisWeek = new Map<string, number>();
  let workoutsThisWeek = 0;
  for (const w of history) {
    if (Date.parse(w.finishedAt) < since) continue;
    workoutsThisWeek++;
    const trained = new Set(w.exercises.map((e) => content.exById.get(e.exerciseId)?.goal_id).filter(Boolean) as string[]);
    for (const g of trained) doneThisWeek.set(g, (doneThisWeek.get(g) ?? 0) + 1);
  }
  const planned = week.days.length;
  const todayKeys = new Set(goalsForToday(
    active.map((g) => ({ key: g.goal_id, priority: g.priority })), planned, doneThisWeek, planned - workoutsThisWeek,
  ));

  // 2. Muscles resting before an attempt day.
  const rest = restedMuscles(attempts
    .filter((a) => a.status === 'scheduled')
    .map((a) => {
      const ex = content.exById.get(a.exerciseId);
      return { daysAway: daysUntil(a.scheduledDate, now), primary: ex?.primary_muscle ?? '', secondary: ex?.secondary_muscles ?? [] };
    }));

  // 3. Stage exercise per goal; resting ones are dropped with a note.
  const allPicks = active.flatMap((goal) => {
    const pick = pickStage(goal, content.stages, content.exById, fit.ctx);
    return pick ? [{ goal, ...pick, resting: rest.has(pick.exercise.primary_muscle) }] : [];
  });
  let picks = allPicks.filter((p) => todayKeys.has(p.goal.goal_id) && !p.resting);
  // When the rotation leaves nothing to train (all of today's goals rest), train what can be trained.
  if (picks.length === 0) picks = allPicks.filter((p) => !p.resting);

  const notes: string[] = [];
  for (const p of allPicks) if (p.resting) notes.push(texts.rested(exName(p.exercise)));
  const trainable = allPicks.filter((p) => !p.resting).length;
  if (picks.length > 0 && picks.length < trainable) {
    notes.push(texts.rotation(picks.map((p) => exName(p.exercise)).join(', ')));
  }

  const lasts = await lastPerformances(userId, picks.map((p) => p.exercise.id));
  const lastFinished = history.length > 0 ? history[history.length - 1].finishedAt : null;
  const longBreak = (daysSince(lastFinished, now) ?? 0) >= LONG_BREAK_DAYS;
  if (longBreak) notes.push(texts.welcomeBack);

  let rows: PlannedRow[] = picks.map((pick) => {
    // The opening-check number belongs to the goal's current stage exercise, and
    // it wins over sessions logged before it was given.
    // A number given after the last workout (e.g. when adding a goal) was confirmed
    // by the user, so it still counts after a long break.
    const given = pick.goal.baseline_at ?? null;
    const fresh = Boolean(given && (!lastFinished || Date.parse(given) > Date.parse(lastFinished)));
    const baseline = (!longBreak || fresh) && !pick.lowered ? pick.goal.baseline_value ?? null : null;
    const baselineAt = baseline ? pick.goal.baseline_at ?? null : null;
    let last = longBreak ? null : lasts.get(pick.exercise.id) ?? null;
    if (last && baselineAt && Date.parse(last.finishedAt) < Date.parse(baselineAt)) last = null;
    const feltEasy = Boolean(last && (last.feedback === 'easy' || last.workoutFeedback === 'easy'));
    if (feltEasy) notes.push(texts.easier(exName(pick.exercise)));
    const isTop = !content.stages.some((s) => s.goal_id === pick.goal.goal_id && s.stage > pick.stage.stage);
    const value = plannedValue({
      last: last ? Math.max(...last.values) : null,
      feltEasy,
      baseline,
      stage: pick.stage, isTop,
    });
    let sets = plannedSets(pick.stage.sets, last?.hardInARow ?? 0);
    if (sets < pick.stage.sets) notes.push(texts.fewerSets(exName(pick.exercise)));
    if (longBreak) sets = shortSets(sets);
    if (pick.lowered) notes.push(texts.lowerStage(exName(pick.exercise)));
    // Past the last stage's maximum the range shown in the workout grows with the plan.
    const stage = value > pick.stage.target_max ? { ...pick.stage, target_max: value } : pick.stage;
    return { exercise: pick.exercise, goalId: pick.goal.goal_id, stage, planned: value, sets, role: 'main' as const };
  });

  // 5. Accessories: variations and support work for today's goals, rotating
  //    between workouts, as many as the session length allows.
  const lastDone = new Map<string, number>();
  for (const w of history) for (const e of w.exercises) lastDone.set(e.exerciseId, Date.parse(w.finishedAt));
  const setsByMuscle = new Map<string, number>();
  for (const r of rows) setsByMuscle.set(r.exercise.primary_muscle, (setsByMuscle.get(r.exercise.primary_muscle) ?? 0) + r.sets);
  const mainIds = new Set(rows.map((r) => r.exercise.id));
  const accByKey = new Map<string, GoalAccessory>();
  const options = picks.flatMap((p) => {
    const main = rows.find((r) => r.goalId === p.goal.goal_id);
    return openAccessories(p.goal.goal_id, p.goal.current_stage, main?.planned ?? null, content.accessories, content.exById, fit.ctx)
      .filter((a) => !mainIds.has(a.exercise_id) && !rest.has(content.exById.get(a.exercise_id)!.primary_muscle))
      .map((a) => {
        accByKey.set(`${a.goal_id}:${a.exercise_id}`, a);
        return {
          key: a.exercise_id, goal: a.goal_id, muscle: content.exById.get(a.exercise_id)!.primary_muscle,
          sets: a.sets, lastDoneAt: lastDone.get(a.exercise_id) ?? null, sortOrder: a.sort_order,
        };
      });
  });
  const chosen = pickAccessories(picks.map((p) => p.goal.goal_id), options, accessoryBudget(week.minutes), setsByMuscle);
  const accLasts = await lastPerformances(userId, chosen.map((c) => c.key));
  for (const c of chosen) {
    const a = accByKey.get(`${c.goal}:${c.key}`)!;
    const exercise = content.exById.get(a.exercise_id)!;
    const main = rows.find((r) => r.goalId === a.goal_id);
    const last = longBreak ? null : accLasts.get(a.exercise_id) ?? null;
    const sameMeasure = main && main.exercise.measure_type.startsWith('reps') === exercise.measure_type.startsWith('reps');
    const planned = accessoryValue({
      last: last ? Math.max(...last.values) : null,
      feltEasy: Boolean(last && (last.feedback === 'easy' || last.workoutFeedback === 'easy')),
      mainPlanned: sameMeasure ? main.planned : null, scale: a.scale, range: a,
    });
    let sets = plannedSets(a.sets, last?.hardInARow ?? 0);
    if (longBreak) sets = shortSets(sets);
    const stage: ProgressionStage = {
      goal_id: a.goal_id, stage: 0, exercise_id: a.exercise_id, sets: a.sets, target_min: a.target_min,
      target_max: a.target_max, rest_seconds: a.rest_seconds, advance_rule: null, regress_rule: null, notes: null,
    };
    rows.push({ exercise, goalId: a.goal_id, stage, planned, sets, role: 'accessory' });
  }

  if (opts.short) {
    rows = rows.slice(0, SHORT_MAX_EXERCISES).map((r) => ({ ...r, sets: shortSets(r.sets) }));
    notes.unshift(texts.short);
  }

  const explanation = notes.length > 0 ? notes.join(' ') : (history.length > 0 ? texts.keep : texts.first);
  return {
    rows, explanation, locationId: fit.locationId, frozen: fit.ctx.frozen,
    lasts, daysSinceLast: daysSince(lastFinished, now), longBreak,
  };
}

/** Creates today's workout for the user (status in_progress) and returns its id. */
export async function createWorkout(
  userId: string, texts: PlanTexts, exName: (ex: Exercise) => string, opts: PlanOptions = {},
): Promise<string> {
  const plan = await planWorkout(userId, texts, exName, opts);
  const { locationId } = plan;
  let { rows, explanation } = plan;
  let generator: 'rules' | 'ai' = 'rules';

  // The AI may tune the rules plan inside its limits; anything else keeps the rules plan.
  if (rows.length > 0 && await aiEnabled(userId)) {
    const ai = await generateAiPlan({
      language: opts.language ?? 'en',
      short: Boolean(opts.short),
      rulesNote: explanation,
      daysSinceLastWorkout: plan.daysSinceLast,
      candidates: rows.map((r) => {
        const last = plan.longBreak ? null : plan.lasts.get(r.exercise.id) ?? null;
        return {
          exerciseId: r.exercise.id, min: r.stage.target_min, max: r.stage.target_max,
          maxSets: r.sets, rulesSets: r.sets, rulesValue: r.planned,
          name: r.exercise.name, goal: r.goalId, measure: r.exercise.measure_type,
          lastValues: last?.values ?? [], lastFeedback: last?.feedback ?? last?.workoutFeedback ?? null,
        };
      }),
    });
    if (ai) {
      const byId = new Map(rows.map((r) => [r.exercise.id, r]));
      rows = ai.rows.map((a) => ({ ...byId.get(a.exerciseId)!, sets: a.sets, planned: a.value }));
      explanation = ai.explanation;
      generator = 'ai';
    }
  }

  const today = isoDate(new Date());
  const { data: workout, error } = await supabaseAdmin
    .from('workouts')
    .insert({
      user_id: userId, scheduled_date: today, status: 'in_progress', started_at: new Date().toISOString(),
      location_id: locationId, generator, explanation,
    })
    .select('id')
    .single();
  if (error || !workout) throw new Error(error?.message ?? 'Could not create workout');

  // Exercises in parallel: one round trip instead of one per exercise.
  await Promise.all(rows.map((r, i) => insertExercise(workout.id, (i + 1) * 10, r.exercise.id, r.goalId, { ...r.stage, sets: r.sets }, r.planned, undefined, r.role)));
  return workout.id as string;
}

/** Inserts one exercise into a workout with one empty set row per planned set. */
export async function insertExercise(
  workoutId: string, position: number, exerciseId: string, goalId: string | null,
  stage: Pick<ProgressionStage, 'sets' | 'target_min' | 'target_max' | 'rest_seconds'>, planned: number,
  replacesId?: string, role: ExerciseRole = 'main',
) {
  const { data: we, error } = await supabaseAdmin
    .from('workout_exercises')
    .insert({
      workout_id: workoutId, position, exercise_id: exerciseId, goal_id: goalId,
      planned_sets: stage.sets, target_min: stage.target_min, target_max: stage.target_max,
      rest_seconds: stage.rest_seconds, replaces_id: replacesId ?? null,
      // Only accessories name their role, so main rows save before the accessories migration too.
      ...(role === 'accessory' ? { role } : {}),
    })
    .select('id')
    .single();
  if (error || !we) throw new Error(error?.message ?? 'Could not add exercise');
  await supabaseAdmin.from('workout_sets').insert(
    Array.from({ length: stage.sets }, (_, k) => ({ workout_exercise_id: we.id, set_number: k + 1, planned_value: planned })),
  );
  return we.id as string;
}

/**
 * After a finished workout: move each goal up a stage when every set hit the
 * stage maximum in this and the previous session, and down a stage when sets
 * fell below the minimum in both. Only exercises at the goal's current stage count.
 *
 * Swapping the current stage's exercise away as "too hard" also lowers the
 * goal one stage, so the next workout starts from what the user can do. It is
 * the only swap reason that lowers difficulty ("no equipment" and
 * "uncomfortable" never do), and the exercise must not have been done.
 */
export async function applyProgression(userId: string, workoutId: string) {
  const [{ data: exercises }, { data: goals }, content] = await Promise.all([
    supabaseAdmin.from('workout_exercises').select('*, workout_sets(actual_value)').eq('workout_id', workoutId).in('status', ['done', 'swapped']),
    supabaseAdmin.from('user_goals').select('*').eq('user_id', userId).is('archived_at', null),
    loadContent(),
  ]);

  const done = (exercises ?? []).filter((we) => we.status === 'done');
  const prevs = await lastPerformances(userId, done.map((we) => we.exercise_id), workoutId);
  const changes = new Map<string, number>();   // user_goals.id → new stage

  for (const we of exercises ?? []) {
    const goal = (goals ?? []).find((g) => g.goal_id === we.goal_id) as UserGoal | undefined;
    if (!goal || changes.has(goal.id) || we.role === 'accessory') continue;
    const stage = content.stages.find((s) => s.goal_id === goal.goal_id && s.exercise_id === we.exercise_id);
    if (!stage || stage.stage !== goal.current_stage) continue;

    if (we.status === 'swapped') {
      if (we.swap_reason === 'too_hard' && goal.current_stage > 1) changes.set(goal.id, goal.current_stage - 1);
      continue;
    }

    const values = (we.workout_sets as { actual_value: number | null }[]).map((s) => s.actual_value ?? 0);
    const prev   = prevs.get(we.exercise_id) ?? null;
    const next = nextStage(goal.current_stage, values, prev?.values ?? null, stage,
      content.stages.some((s) => s.goal_id === goal.goal_id && s.stage === goal.current_stage + 1));
    if (next !== goal.current_stage) changes.set(goal.id, next);
  }

  // A new stage means a new exercise: the opening-check number no longer applies.
  const hadBaseline = new Set((goals ?? []).filter((g) => g.baseline_value != null).map((g) => g.id as string));
  await Promise.all([...changes].map(([id, stage]) => supabaseAdmin.from('user_goals')
    .update(hadBaseline.has(id) ? { current_stage: stage, baseline_value: null } : { current_stage: stage }).eq('id', id)));
}

/** Workouts left open for more than 3 hours are saved as partial. */
export async function closeStaleWorkouts(userId: string) {
  const cutoff = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
  await supabaseAdmin
    .from('workouts')
    .update({ status: 'partial', finished_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('status', 'in_progress')
    .lt('started_at', cutoff);
}
