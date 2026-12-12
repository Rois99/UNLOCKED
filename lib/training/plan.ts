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
import {
  TABATA, adjustRest, adjustSets, balanceMixed, finisherAllowed, isLegs, nextLoad, pickExtras, planTabata, rulesFor, styleFilter, tabataBlocks, tabataOpen,
  type BodyGoal, type Style, type Variant,
} from '@/lib/training/styles';
import { loadExtraWeek, loadFinisherWeek, loadPrefs, loadTabataWeek } from '@/lib/training/prefs';
import { bodyWeight, estimateStrength, estimateWeight, ownedFor, snapDown, stepWeight, type Strength } from '@/lib/training/loads';
import { bestSets } from '@/lib/training/history';
import { cycleFor, dayFor, dayPatterns, extraAccessorySlots, goalRole, patternOf, resolveSplit, setsForRole, type DayRole, type DayType, type Pattern } from '@/lib/training/split';
import type { BodyArea, Exercise, ExerciseCategory, ExerciseRole, Feedback, GoalAccessory, PoolEntry, ProgressionStage, UserGoal } from '@/types';

export type FitContext = { equipment: string[] | null; frozen: BodyArea[] };
export type Inventory = { dumbbells: number[]; kettlebells: number[] };

/** A full gym has everything the other equipment keys name. */
const IN_A_GYM = ['pull_up_bar', 'parallel_bars', 'band', 'bench', 'rings', 'dumbbells', 'barbell', 'kettlebell'];

/** An exercise fits when its equipment is available and none of its body areas is frozen. */
export function fits(ex: Pick<Exercise, 'equipment' | 'body_areas'>, ctx: FitContext): boolean {
  const have = ctx.equipment?.includes('gym') ? [...ctx.equipment, ...IN_A_GYM] : ctx.equipment;
  const equipmentOk = have === null || ex.equipment.every((e) => have.includes(e));
  const areasOk     = !ex.body_areas.some((a) => ctx.frozen.includes(a));
  return equipmentOk && areasOk;
}

export async function loadFitContext(userId: string, locationId?: string | null) {
  // '*' so the owned weights come along once their columns exist, without breaking before.
  const locQuery = supabaseAdmin.from('training_locations').select('*').eq('user_id', userId);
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
    /** Dumbbells and kettlebells the user owns at this place (kg each); empty = not listed. */
    inventory: {
      dumbbells:   ((loc?.dumbbell_kg as (number | string)[] | undefined) ?? []).map(Number),
      kettlebells: ((loc?.kettlebell_kg as (number | string)[] | undefined) ?? []).map(Number),
    } satisfies Inventory,
  };
}

/** Goals' stages and every exercise. Small static tables; read once per request. */
export const loadContent = cache(async () => {
  const [{ data: stages }, { data: exercises }, { data: accessories }, { data: pools, error: poolsError }] = await Promise.all([
    supabaseAdmin.from('progression_stages').select('*'),
    supabaseAdmin.from('exercises').select('*'),
    // Empty (error) before the accessories migration has run: workouts are then main exercises only.
    supabaseAdmin.from('goal_accessories').select('*'),
    // Error before the styles migration: no styles, general goals, weights or Tabata yet.
    supabaseAdmin.from('exercise_pools').select('*'),
  ]);
  const exById = new Map((exercises ?? []).map((e) => [e.id as string, {
    ...e,
    category: (e.category ?? 'calisthenics') as ExerciseCategory,
    loaded: Boolean(e.loaded),
    start_weight: e.start_weight == null ? null : Number(e.start_weight),
    weight_step: e.weight_step == null ? null : Number(e.weight_step),
  } as Exercise]));
  return {
    stages: (stages ?? []) as ProgressionStage[], exById,
    accessories: ((accessories ?? []) as GoalAccessory[]).map((a) => ({ ...a, scale: a.scale === null ? null : Number(a.scale) })),
    pools: ((pools ?? []) as PoolEntry[]).filter((p) => exById.has(p.exercise_id)),
    /** The styles migration has run (weights, Tabata, new roles can be saved). */
    v2: !poolsError,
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

export type LastPerformance = {
  values: number[]; feedback: Feedback | null; workoutFeedback: Feedback | null;
  /** Heaviest weight logged in that session (kg), or null. */
  weight: number | null;
  finishedAt: string;
  /** How many of the most recent sessions in a row (up to 2) felt hard. */
  hardInARow: number;
};

/**
 * Most recent finished performance of each exercise by this user (excluding
 * one workout), in a single query. Looks back one year.
 */
export async function lastPerformances(
  userId: string, exerciseIds: string[], excludeWorkoutId?: string, withWeight = false,
): Promise<Map<string, LastPerformance>> {
  const result = new Map<string, LastPerformance>();
  const ids = [...new Set(exerciseIds)];
  if (ids.length === 0) return result;

  const since = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString();
  const { data } = await supabaseAdmin
    .from('workout_exercises')
    .select(`*, workouts!inner(user_id, status, finished_at, feedback), workout_sets(set_number, actual_value${withWeight ? ', actual_weight' : ''})`)
    .in('exercise_id', ids)
    .eq('status', 'done')
    .eq('workouts.user_id', userId)
    .in('workouts.status', ['completed', 'partial'])
    .gte('workouts.finished_at', since);

  type Row = {
    exercise_id: string;
    workout_id: string;
    role?: string | null;
    feedback: Feedback | null;
    workouts: { finished_at: string | null; feedback: Feedback | null };
    workout_sets: { set_number: number; actual_value: number | null; actual_weight?: number | string | null }[];
  };
  const rows = ((data ?? []) as unknown as Row[])
    // Tabata rounds log seconds of work, not the exercise's usual reps.
    .filter((r) => r.workout_id !== excludeWorkoutId && r.workouts?.finished_at && r.role !== 'tabata')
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
      const weights = r.workout_sets.map((s) => (s.actual_weight == null ? null : Number(s.actual_weight))).filter((w): w is number => w !== null);
      result.set(r.exercise_id, {
        values, feedback: r.feedback, workoutFeedback: r.workouts.feedback, finishedAt: r.workouts.finished_at!, hardInARow: hard(r) ? 1 : 0,
        weight: weights.length > 0 ? Math.max(...weights) : null,
      });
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

export type PlannedRow = {
  exercise: Exercise; goalId: string | null; stage: ProgressionStage; planned: number; sets: number; role: ExerciseRole;
  /** Planned kg for a loaded exercise (per hand for dumbbells). */
  weight?: number | null;
};

/** Notes for the parts the styles add; from the dictionaries (t.styles.plan). */
export type StyleTexts = {
  gymNoEquipment: string;
  bodyGoal: Record<BodyGoal, string>;
  finisher: string;
  tabata: (blocks: number) => string;
  tabataLegs: string;
};

export type PlanOptions = {
  /** The short version: fewer exercises, one set less each. */
  short?: boolean;
  /** Train at this place instead of the default one. */
  locationId?: string | null;
  /** Language of the AI explanation line. */
  language?: 'he' | 'en';
  /** Today's variant: a style or Tabata. Missing = the user's default style. */
  variant?: Variant | null;
  styleTexts?: StyleTexts;
  /** Do the workout as supersets (pairs of different muscles). */
  supersets?: boolean;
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
  const [{ data: goals }, content, fit, history, week, attempts, prefs, tabataWeek, { data: profile }, extraIds, finishersDone] = await Promise.all([
    supabaseAdmin.from('user_goals').select('*').eq('user_id', userId).is('archived_at', null).order('priority'),
    loadContent(),
    loadFitContext(userId, opts.locationId),
    loadHistory(userId),
    loadWeekPlan(userId),
    loadAttempts(userId),
    loadPrefs(userId),
    loadTabataWeek(userId),
    supabaseAdmin.from('profiles').select('weight_kg, height_m').eq('id', userId).maybeSingle(),
    loadExtraWeek(userId),
    loadFinisherWeek(userId),
  ]);
  const active = (goals ?? []) as UserGoal[];
  const now = new Date();
  const hard = prefs.intensity === 'hard';
  const rules = rulesFor(prefs.bodyGoal, prefs.intensity);
  const st = opts.styleTexts;
  const tabataAvailable = content.v2 && tabataOpen(tabataWeek.count);
  // Weights at this place: the gym and mixed variants are offered only then.
  const weightsHere = content.v2 && [...content.exById.values()].some((e) => e.loaded && fits(e, fit.ctx));
  // Until the user picks a style, someone with weights gets the mixed one.
  const defaultStyle: Style = prefs.saved ? prefs.style : weightsHere ? 'mixed' : 'calisthenics';
  const requested = opts.variant ?? defaultStyle;
  const variant: Variant = requested === 'tabata' && !tabataAvailable ? defaultStyle : requested;
  const lastDone = new Map<string, number>();
  for (const w of history) {
    for (const e of w.exercises) lastDone.set(e.exerciseId, Date.parse(w.finishedAt));
    for (const id of w.tabata ?? []) lastDone.set(id, Date.parse(w.finishedAt));
  }
  const lastFinishedAt = history.length > 0 ? history[history.length - 1].finishedAt : null;

  // What the user can do with their own body: best set ever, and the opening-check numbers.
  const body = bodyWeight(profile?.weight_kg == null ? null : Number(profile.weight_kg), profile?.height_m == null ? null : Number(profile.height_m));
  const bestReps = new Map(bestSets(history));
  for (const g of active) {
    const st = content.stages.find((x) => x.goal_id === g.goal_id && x.stage === g.current_stage);
    if (st && g.baseline_value) bestReps.set(st.exercise_id, Math.max(bestReps.get(st.exercise_id) ?? 0, g.baseline_value));
  }
  const loadCtx: LoadCtx = { v2: content.v2, strength: estimateStrength(body.kg, bestReps), inventory: fit.inventory };
  const meta = {
    bodyKg: body.kg, bodyKnown: body.known,
    ownedListed: fit.inventory.dumbbells.length + fit.inventory.kettlebells.length > 0,
    variant, defaultStyle, weightsHere, splitPref: prefs.split, bodyGoal: prefs.bodyGoal, tabataAvailable, v2: content.v2,
    tabataDoneThisWeek: tabataWeek.count, prefsReady: prefs.ready,
  };

  // Tabata: blocks of 8 × 20 s / 10 s from the Tabata pool, nothing else.
  if (variant === 'tabata') {
    const pool = content.pools
      .filter((p) => p.pool === 'tabata' && fits(content.exById.get(p.exercise_id)!, fit.ctx))
      .map((p) => ({ ...p, muscle: content.exById.get(p.exercise_id)!.primary_muscle }));
    const blocks = tabataBlocks(week.minutes);
    let picked = planTabata(pool, opts.short ? 2 : blocks, rules.tabataLegBlocks, lastDone);
    if (opts.short) picked = picked.slice(0, 2);
    const rows: PlannedRow[] = picked.map((p) => ({
      exercise: content.exById.get(p.exercise_id)!, goalId: null, role: 'tabata', sets: TABATA.rounds, planned: TABATA.work,
      stage: tabataStage(p.exercise_id),
    }));
    const notes = [st?.tabata(rows.length) ?? ''];
    if (rules.tabataLegBlocks > 1 && st) notes.push(st.tabataLegs);
    if (opts.short) notes.push(texts.short);
    return {
      rows, explanation: notes.filter(Boolean).join(' '), locationId: fit.locationId, frozen: fit.ctx.frozen,
      lasts: new Map<string, LastPerformance>(), daysSinceLast: daysSince(lastFinishedAt, now), longBreak: false, ...meta,
    };
  }
  const style: Style = variant;

  // 1. Goals for today.
  const since = weekStart(now).getTime();
  const doneThisWeek = new Map<string, number>();
  let workoutsThisWeek = 0;
  for (const w of history) {
    if (Date.parse(w.finishedAt) < since) continue;
    // The week's Tabata is added on top of the plan: it does not use up a training day.
    if (tabataWeek.ids.includes(w.id) || extraIds.includes(w.id)) continue;
    workoutsThisWeek++;
    const trained = new Set(w.exercises.map((e) => content.exById.get(e.exerciseId)?.goal_id).filter(Boolean) as string[]);
    for (const g of trained) doneThisWeek.set(g, (doneThisWeek.get(g) ?? 0) + 1);
  }
  const planned = week.days.length;
  // Merged workouts stand for two of the week's days.
  const daysInWeek = planned + week.mergedDone + (week.mergePending ? 1 : 0);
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
  // Weekly split: today's day type decides which goals are the focus (more
  // sets, the accessories), which are short practice, and which wait.
  const split = resolveSplit(prefs.split, daysInWeek || 3);
  const patternOfGoal = new Map<string, Pattern>();
  for (const s of content.stages) {
    if (s.stage !== 1 || patternOfGoal.has(s.goal_id)) continue;
    patternOfGoal.set(s.goal_id, patternOf(content.exById.get(s.exercise_id)?.primary_muscle));
  }
  const goalPattern = (id: string): Pattern => patternOfGoal.get(id) ?? 'core';
  const cycle = cycleFor(split, active.map((g) => ({ pattern: goalPattern(g.goal_id), priority: g.priority })));
  const slot = workoutsThisWeek + week.mergedDone;
  const day: DayType = dayFor(cycle, slot);
  // A merged workout takes this day and the next one in the cycle.
  // A merge belongs to its week: with no planned day left this week (today
  // included), the next workout is next week's and is not merged.
  const weekdayNow = new Date().getDay();
  const mergeStillThisWeek = week.days.some((d) => d >= weekdayNow);
  // The user picked the merged workout's day: no other planned day may come first.
  const reachedInto = week.mergeInto === null || !week.days.some((d) => d >= weekdayNow && d < week.mergeInto!);
  const merged = week.mergePending && mergeStillThisWeek && reachedInto && !opts.short;
  const day2: DayType | null = merged ? dayFor(cycle, slot + 1) : null;
  const todayPatterns = [...new Set([...dayPatterns(day), ...(day2 ? dayPatterns(day2) : [])])];
  const roleOf = (goalId: string): DayRole => {
    const p = goalPattern(goalId);
    if (todayPatterns.includes(p)) return 'focus';
    return goalRole(split, day, p) === 'practice' ? 'practice' : 'off';
  };
  let picks = allPicks.filter((p) => !p.resting && (roleOf(p.goal.goal_id) === 'focus'
    || (roleOf(p.goal.goal_id) === 'practice' && todayKeys.has(p.goal.goal_id))));
  // A split day with nothing of the user's (e.g. legs day, no leg goal) is
  // trained with the accessories of that pattern; with none, fall back.
  if (picks.length === 0 && split === 'full') picks = allPicks.filter((p) => !p.resting);

  const notes: string[] = [];
  for (const p of allPicks) if (p.resting) notes.push(texts.rested(exName(p.exercise)));
  const trainable = allPicks.filter((p) => !p.resting).length;

  // The weights variant keeps the two highest-priority goals' main exercises; the
  // other goals are trained with weights instead (their accessories stay open).
  // Accessories come from today's focus goals; on a day whose pattern has no
  // goal of the user's, from the framework goals of that pattern.
  const guessStage = Math.min(3, Math.max(1, ...active.map((g) => g.current_stage)));
  const focusGoals: { goalId: string; stage: number; priority: number }[] = allPicks.filter((p) => !p.resting && roleOf(p.goal.goal_id) === 'focus')
    .map((p) => ({ goalId: p.goal.goal_id, stage: p.goal.current_stage, priority: p.goal.priority }));
  for (const pat of todayPatterns) {
    if (focusGoals.some((g) => goalPattern(g.goalId) === pat)) continue;
    for (const id of patternOfGoal.keys()) {
      // No level known for a goal the user does not have: assume the user's
      // general level (their highest stage, at most 3) rather than beginner work.
      if (goalPattern(id) === pat && !active.some((g) => g.goal_id === id)) focusGoals.push({ goalId: id, stage: guessStage, priority: 9 });
    }
  }
  const accGoals = focusGoals.length > 0 ? focusGoals : picks.map((p) => ({ goalId: p.goal.goal_id, stage: p.goal.current_stage, priority: p.goal.priority }));
  // The weights variant keeps the focus goals' main exercises (two at most);
  // the rest of the day is trained with weights.
  const weightsFit = [...content.exById.values()].some((e) => e.category === 'gym' && fits(e, fit.ctx));
  const before = picks.length;
  if (style === 'gym' && weightsFit) {
    const focus = picks.filter((p) => roleOf(p.goal.goal_id) === 'focus').sort((a, b) => a.goal.priority - b.goal.priority);
    picks = (focus.length > 0 ? focus : picks).slice(0, 2);
  }
  const droppedMains = before - picks.length;
  // Named after the weights variant's cut, so it only lists what is in the workout.
  if (picks.length > 0 && picks.length < trainable) {
    // Only the focus goals: the short practice ones are not what the day is about.
    const focusNames = picks.filter((p) => roleOf(p.goal.goal_id) === 'focus');
    notes.push(texts.rotation((focusNames.length > 0 ? focusNames : picks).map((p) => exName(p.exercise)).join(', ')));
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
    // Merged: one set less per focus exercise, so two days fit in ~1.5 sessions.
    const roleSets = Math.max(2, setsForRole(pick.stage.sets, roleOf(pick.goal.goal_id) === 'practice' ? 'practice' : 'focus', hard) - (merged ? 1 : 0));
    let sets = plannedSets(roleSets, last?.hardInARow ?? 0);
    if (sets < roleSets) notes.push(texts.fewerSets(exName(pick.exercise)));
    if (longBreak) sets = shortSets(sets);
    if (pick.lowered) notes.push(texts.lowerStage(exName(pick.exercise)));
    // Past the last stage's maximum the range shown in the workout grows with the plan.
    const stage = value > pick.stage.target_max ? { ...pick.stage, target_max: value } : pick.stage;
    return { exercise: pick.exercise, goalId: pick.goal.goal_id, stage, planned: value, sets, role: 'main' as const };
  });

  // 5. Accessories: variations and support work for today's goals, rotating
  //    between workouts, as many as the session length allows. The style
  //    decides which of them: bodyweight, gym, or both.
  const setsByMuscle = new Map<string, number>();
  for (const r of rows) setsByMuscle.set(r.exercise.primary_muscle, (setsByMuscle.get(r.exercise.primary_muscle) ?? 0) + r.sets);
  const mainIds = new Set(rows.map((r) => r.exercise.id));
  const accByKey = new Map<string, GoalAccessory>();
  // Gaining mass in the mixed style leans on the weights, like the gym style.
  const accessoryStyle: Style = rules.preferLoaded && style === 'mixed' ? 'gym' : style;
  let gymWanted = false, gymFound = false;
  const options = accGoals.flatMap((p) => {
    const main = rows.find((r) => r.goalId === p.goalId);
    const own = active.some((g) => g.goal_id === p.goalId);
    const open = openAccessories(p.goalId, p.stage, own ? main?.planned ?? null : undefined, content.accessories, content.exById, fit.ctx)
      .filter((a) => !mainIds.has(a.exercise_id) && !rest.has(content.exById.get(a.exercise_id)!.primary_muscle))
      .map((a) => ({ ...a, category: content.exById.get(a.exercise_id)!.category ?? 'calisthenics' }));
    if (style !== 'calisthenics') {
      gymWanted = true;
      if (open.some((a) => a.category === 'gym')) gymFound = true;
    }
    return styleFilter(accessoryStyle, open)
      .map((a) => {
        accByKey.set(`${a.goal_id}:${a.exercise_id}`, a);
        return {
          key: a.exercise_id, goal: a.goal_id, muscle: content.exById.get(a.exercise_id)!.primary_muscle,
          sets: a.sets, lastDoneAt: lastDone.get(a.exercise_id) ?? null, sortOrder: a.sort_order,
        };
      });
  });
  if (gymWanted && !gymFound && st) notes.push(st.gymNoEquipment);
  // The gym variant fits one more accessory: that is where the weights are.
  const budget = accessoryBudget(week.minutes) + extraAccessorySlots(split, rows.length) + (merged ? 2 : 0) + (style === 'gym' && gymFound ? 1 + droppedMains : 0);
  const accOrder = [...accGoals].sort((a, b) => a.priority - b.priority).map((g) => g.goalId);
  const picked = pickAccessories(accOrder, options, budget, setsByMuscle);
  // Options come out sorted (least recently done first), so the swap takes the best of the other kind.
  const sorted = [...options].sort((a, b) => (a.lastDoneAt ?? -1) - (b.lastDoneAt ?? -1) || a.sortOrder - b.sortOrder);
  const chosen = accessoryStyle === 'mixed'
    ? balanceMixed(picked, sorted, (o) => content.exById.get(o.key)?.category ?? 'calisthenics')
    : picked;

  // 6. Extras from the general goal: core for abs, legs for weight loss.
  const taken = new Set([...mainIds, ...chosen.map((c) => c.key)]);
  const extraPool = rules.extras
    ? content.pools.filter((p) => {
      const ex = content.exById.get(p.exercise_id)!;
      return p.pool === rules.extras!.pool && fits(ex, fit.ctx) && !rest.has(ex.primary_muscle)
        && (style !== 'calisthenics' || ex.category !== 'gym');
    })
    : [];
  const extras = rules.extras && !opts.short ? pickExtras(extraPool, rules.extras.count(week.minutes, week.days.length, hard), taken, lastDone) : [];
  if (prefs.bodyGoal && prefs.bodyGoal !== 'general' && st) notes.push(st.bodyGoal[prefs.bodyGoal]);

  const accLasts = await lastPerformances(userId, [...chosen.map((c) => c.key), ...extras.map((x) => x.exercise_id)], undefined, content.v2);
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
    let sets = plannedSets(adjustSets(a.sets, rules), last?.hardInARow ?? 0);
    if (longBreak) sets = shortSets(sets);
    const stage: ProgressionStage = {
      goal_id: a.goal_id, stage: 0, exercise_id: a.exercise_id, sets, target_min: a.target_min,
      target_max: a.target_max, rest_seconds: adjustRest(a.rest_seconds, rules), advance_rule: null, regress_rule: null, notes: null,
    };
    rows.push({ exercise, goalId: a.goal_id, stage, planned, sets, role: 'accessory', ...loadFor(exercise, last, stage, loadCtx) });
  }
  for (const x of extras) {
    const exercise = content.exById.get(x.exercise_id)!;
    const last = longBreak ? null : accLasts.get(x.exercise_id) ?? null;
    const planned = plannedValue({
      last: last ? Math.max(...last.values) : null,
      feltEasy: Boolean(last && (last.feedback === 'easy' || last.workoutFeedback === 'easy')),
      baseline: null, stage: x, isTop: false,
    });
    let sets = plannedSets(x.sets, last?.hardInARow ?? 0);
    if (longBreak) sets = shortSets(sets);
    const stage: ProgressionStage = {
      goal_id: '', stage: 0, exercise_id: x.exercise_id, sets, target_min: x.target_min, target_max: x.target_max,
      rest_seconds: adjustRest(x.rest_seconds, rules), advance_rule: null, regress_rule: null, notes: null,
    };
    rows.push({ exercise, goalId: null, stage, planned, sets, role: 'extra', ...loadFor(exercise, last, stage, loadCtx) });
  }

  // 7. Weight loss: one Tabata block to finish a long enough session, while the week's HIIT is under the cap.
  if (content.v2 && rules.finisherFromMinutes !== null && week.minutes >= rules.finisherFromMinutes && !opts.short && rows.length > 0
    && finisherAllowed(tabataWeek.count + finishersDone, hard)) {
    const pool = content.pools
      .filter((p) => p.pool === 'tabata' && !taken.has(p.exercise_id) && !extras.some((x) => x.exercise_id === p.exercise_id))
      .filter((p) => { const ex = content.exById.get(p.exercise_id)!; return fits(ex, fit.ctx) && !rest.has(ex.primary_muscle) && isLegs(ex.primary_muscle); })
      .map((p) => ({ ...p, muscle: content.exById.get(p.exercise_id)!.primary_muscle }));
    const [fin] = planTabata(pool, 1, 1, lastDone);
    if (fin) {
      rows.push({ exercise: content.exById.get(fin.exercise_id)!, goalId: null, role: 'tabata', sets: TABATA.rounds, planned: TABATA.work, stage: tabataStage(fin.exercise_id) });
      if (st) notes.push(st.finisher);
    }
  }

  if (opts.short) {
    rows = rows.slice(0, SHORT_MAX_EXERCISES).map((r) => ({ ...r, sets: shortSets(r.sets) }));
    notes.unshift(texts.short);
  }

  const explanation = notes.length > 0 ? notes.join(' ') : (history.length > 0 ? texts.keep : texts.first);
  return {
    rows, explanation, locationId: fit.locationId, frozen: fit.ctx.frozen,
    lasts, daysSinceLast: daysSince(lastFinished, now), longBreak, ...meta, split, day, day2, cycle, merged,
  };
}

/** A Tabata block as a stage: 8 rounds of 20 s, 10 s rest. */
export function tabataStage(exerciseId: string): ProgressionStage {
  return {
    goal_id: '', stage: 0, exercise_id: exerciseId, sets: TABATA.rounds, target_min: TABATA.work, target_max: TABATA.work,
    rest_seconds: TABATA.rest, advance_rule: null, regress_rule: null, notes: null,
  };
}

export type LoadCtx = { v2: boolean; strength: Strength; inventory: Inventory };

/**
 * Planned weight and reps of a loaded exercise; nothing for bodyweight ones.
 * First time: estimated from the user's bodyweight strength (lib/training/loads).
 * After that: double progression (styles.nextLoad). Always on a weight the user owns.
 */
export function loadFor(ex: Exercise, last: LastPerformance | null, range: { target_min: number; target_max: number }, c: LoadCtx) {
  if (!c.v2 || !ex.loaded) return {};
  const step = ex.weight_step ?? 2.5;
  const owned = ownedFor(ex.equipment, c.inventory);
  const minimum = ex.equipment.includes('barbell') ? 20 : step;
  if (!last || last.weight === null) {
    const est = estimateWeight(ex.id, range.target_min, c.strength) ?? ex.start_weight ?? step * 4;
    return { weight: snapDown(est, owned, step, minimum), planned: range.target_min };
  }
  const next = nextLoad({
    last: { weight: last.weight, reps: last.values },
    feltEasy: last.feedback === 'easy' || last.workoutFeedback === 'easy',
    feltHard: last.hardInARow > 0,
    range, start: last.weight, step,
  });
  const dir = next.weight > last.weight ? 1 : next.weight < last.weight ? -1 : 0;
  const weight = dir === 0 ? snapDown(last.weight, owned, step, minimum) : stepWeight(last.weight, dir, owned, step, minimum);
  return { weight, planned: next.reps };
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
  // It only sees plans of the skill goals (no Tabata, no weights).
  if (rows.length > 0 && plan.variant !== 'tabata' && rows.every((r) => r.role === 'main' || r.role === 'accessory') && !rows.some((r) => r.weight != null) && await aiEnabled(userId)) {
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
          name: r.exercise.name, goal: r.goalId ?? '', measure: r.exercise.measure_type,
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
  const base = {
    user_id: userId, scheduled_date: today, status: 'in_progress', started_at: new Date().toISOString(),
    location_id: locationId, generator, explanation,
    // Only after the styles migration: the columns do not exist before it.
    ...(plan.v2 ? { kind: plan.variant === 'tabata' ? 'tabata' : 'regular', style: plan.variant } : {}),
  };
  const ss = Boolean(opts.supersets) && plan.variant !== 'tabata';
  let { data: workout, error } = await supabaseAdmin.from('workouts').insert(ss ? { ...base, supersets: true } : base).select('id').single();
  // Before the supersets migration: the usual workout.
  if (error && ss) ({ data: workout, error } = await supabaseAdmin.from('workouts').insert(base).select('id').single());
  if (error || !workout) throw new Error(error?.message ?? 'Could not create workout');
  // The merge is used up by this workout.
  if ('merged' in plan && plan.merged) {
    const sunday = isoDate(weekStart(new Date()));
    const { data: o } = await supabaseAdmin.from('schedule_overrides').select('*').eq('user_id', userId).eq('week_start', sunday).maybeSingle();
    await supabaseAdmin.from('schedule_overrides').update({ merge_pending: false, merged_done: Number(o?.merged_done ?? 0) + 1 }).eq('user_id', userId).eq('week_start', sunday);
  }

  // Exercises in parallel: one round trip instead of one per exercise.
  await Promise.all(rows.map((r, i) => insertExercise(workout.id, (i + 1) * 10, r.exercise.id, r.goalId, { ...r.stage, sets: r.sets }, r.planned, undefined, r.role, r.weight ?? null)));
  return workout.id as string;
}

/** Inserts one exercise into a workout with one empty set row per planned set. */
export async function insertExercise(
  workoutId: string, position: number, exerciseId: string, goalId: string | null,
  stage: Pick<ProgressionStage, 'sets' | 'target_min' | 'target_max' | 'rest_seconds'>, planned: number,
  replacesId?: string, role: ExerciseRole = 'main', weight: number | null = null,
) {
  const { data: we, error } = await supabaseAdmin
    .from('workout_exercises')
    .insert({
      workout_id: workoutId, position, exercise_id: exerciseId, goal_id: goalId,
      planned_sets: stage.sets, target_min: stage.target_min, target_max: stage.target_max,
      rest_seconds: stage.rest_seconds, replaces_id: replacesId ?? null,
      // Only accessories name their role, so main rows save before the accessories migration too.
      ...(role !== 'main' ? { role } : {}),
    })
    .select('id')
    .single();
  if (error || !we) throw new Error(error?.message ?? 'Could not add exercise');
  await supabaseAdmin.from('workout_sets').insert(
    Array.from({ length: stage.sets }, (_, k) => ({
      workout_exercise_id: we.id, set_number: k + 1, planned_value: planned,
      ...(weight !== null ? { planned_weight: weight } : {}),
    })),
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
    if (!goal || changes.has(goal.id) || (we.role && we.role !== 'main')) continue;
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
