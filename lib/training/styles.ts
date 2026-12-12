/**
 * Workout styles, general goals, loaded (weighted) exercises and Tabata.
 * Pure rules, no database access, so all of it is unit-tested.
 *
 *  - The app always composes the workout. The user does not edit it; they pick
 *    one of the variants the app builds for today (a style, or Tabata), and a
 *    default style in /style.
 *  - A style decides which accessory pool fills the workout around the skill
 *    goals' main exercises: calisthenics only, gym first, or both mixed.
 *    New styles (yoga) plug in here: a key, the exercise categories it uses.
 *  - A general goal (lose weight, abs, gain mass) tunes the same plan: rests,
 *    sets, extra exercises from a pool, a Tabata finisher.
 */
import type { ExerciseCategory } from '@/types';

// ── Styles ──────────────────────────────────────────────────────────────────

export const STYLES = ['calisthenics', 'gym', 'mixed'] as const;
export type Style = (typeof STYLES)[number];
/** Shown on the style screen as "coming soon"; not plannable yet. */
export const FUTURE_STYLES = ['yoga'] as const;
/** What the user can pick for today: a style, or the week's Tabata. */
export type Variant = Style | 'tabata';
export const VARIANTS: Variant[] = [...STYLES, 'tabata'];

export function isStyle(v: unknown): v is Style {
  return typeof v === 'string' && (STYLES as readonly string[]).includes(v);
}
export function isVariant(v: unknown): v is Variant {
  return v === 'tabata' || isStyle(v);
}

/** Exercise categories a style draws accessories from, most preferred first. */
export const STYLE_CATEGORIES: Record<Style, ExerciseCategory[]> = {
  calisthenics: ['calisthenics'],
  gym:          ['gym', 'calisthenics'],
  mixed:        ['calisthenics', 'gym'],
};

/**
 * Accessory options of one goal for a style (pure). Calisthenics keeps only
 * bodyweight work. Gym keeps only gym exercises when at least one of them fits
 * the place, else falls back to bodyweight. Mixed keeps both, so the rotation
 * alternates between them.
 */
export function styleFilter<T extends { category: ExerciseCategory }>(style: Style, options: T[]): T[] {
  const allowed = options.filter((o) => STYLE_CATEGORIES[style].includes(o.category));
  if (style !== 'gym') return allowed;
  const gym = allowed.filter((o) => o.category === 'gym');
  return gym.length > 0 ? gym : allowed;
}

// ── General goals ───────────────────────────────────────────────────────────

export const BODY_GOALS = ['general', 'lose_weight', 'abs', 'gain_mass'] as const;
export type BodyGoal = (typeof BODY_GOALS)[number];
export function isBodyGoal(v: unknown): v is BodyGoal {
  return typeof v === 'string' && (BODY_GOALS as readonly string[]).includes(v);
}

export type BodyGoalRules = {
  /** Rest between sets is multiplied by this (never under MIN_REST). */
  restFactor: number;
  /** Sets added to every accessory (capped at MAX_ACCESSORY_SETS). */
  extraAccessorySets: number;
  /** Extra exercises per workout from a pool, by session length. */
  extras: { pool: 'core' | 'legs_burn'; count: (minutes: number, days: number, hard: boolean) => number } | null;
  /** A one-block Tabata at the end of a regular workout (sessions of this length and up). */
  finisherFromMinutes: number | null;
  /** Prefer exercises with an external load among the accessories. */
  preferLoaded: boolean;
  /** Tabata blocks that train the legs, at least. */
  tabataLegBlocks: number;
};

/**
 * Shortest rest the weight-loss rule may cut to. Rest under ~60 s costs a
 * little muscle growth (Singer et al. 2024, Front Sports Act Living); 45 s
 * keeps the session dense without going far below that.
 */
export const MIN_REST = 45;
export const MAX_ACCESSORY_SETS = 5;

/**
 * How each general goal shapes the plan. Placeholder values for the coach:
 *  - lose weight: shorter rests, extra leg work (big muscles burn the most),
 *    a Tabata finisher from 45 minutes, legs in at least two Tabata blocks.
 *  - abs: 2-3 core exercises every workout, from a weekly volume target
 *    (see coreExercises).
 *  - gain mass: one more set on accessories, longer rests, weighted
 *    exercises first among the accessories.
 */
export const BODY_GOAL_RULES: Record<BodyGoal, BodyGoalRules> = {
  general:     { restFactor: 1,    extraAccessorySets: 0, extras: null, finisherFromMinutes: null, preferLoaded: false, tabataLegBlocks: 1 },
  lose_weight: { restFactor: 0.75, extraAccessorySets: 0, extras: { pool: 'legs_burn', count: (m) => (m >= 60 ? 2 : 1) }, finisherFromMinutes: 45, preferLoaded: false, tabataLegBlocks: 2 },
  abs:         { restFactor: 1,    extraAccessorySets: 0, extras: { pool: 'core', count: (m, d, h) => coreExercises(m, d, h) }, finisherFromMinutes: null, preferLoaded: false, tabataLegBlocks: 1 },
  gain_mass:   { restFactor: 1.25, extraAccessorySets: 1, extras: null, finisherFromMinutes: null, preferLoaded: true, tabataLegBlocks: 1 },
};

/**
 * Core exercises per workout for the abs goal. The abs grow like any other
 * muscle: weekly hard sets drive it, about 10-20 a week (Schoenfeld et al.
 * 2017, Pelland et al. 2024), so the target is ~15 direct sets a week (20 on
 * hard), 3 sets an exercise, spread over the training days. Never under 2 a
 * workout, at most 3, and 2 in a session under 45 minutes. Core work does
 * not burn the belly fat over it (Vispute et al. 2011, JSCR): that is the
 * weight-loss side.
 */
export const CORE_WEEKLY_SETS = 15;
export const CORE_WEEKLY_SETS_HARD = 20;
export function coreExercises(minutes: number, days: number, hard = false): number {
  const weekly = hard ? CORE_WEEKLY_SETS_HARD : CORE_WEEKLY_SETS;
  const n = Math.ceil(weekly / 3 / Math.max(1, days));
  return Math.max(2, Math.min(minutes < 45 ? 2 : 3, n));
}

/**
 * How hard the week is. "hard" = the top of the evidence ranges, not past
 * them: one more set on accessories and on practice lifts, up to 6 sets on a
 * focus lift (under the ~11 sets per muscle per session where more stops
 * helping, Remmert et al. 2025), ~20 weekly sets per muscle (Pelland et al.
 * 2024: more volume, more growth, with smaller returns), and one more HIIT
 * block a week.
 */
export const INTENSITIES = ['normal', 'hard'] as const;
export type Intensity = (typeof INTENSITIES)[number];
export const isIntensity = (v: unknown): v is Intensity => v === 'normal' || v === 'hard';

/**
 * HIIT blocks a week (the weekly Tabata workout and the 4-minute finishers
 * together). ACSM's HIIT guidance: 2-3 sessions a week with recovery between,
 * as high-intensity work every day raises injury and overtraining risk; done
 * after the strength work it does not cost muscle growth (Schumann et al.
 * 2022, Sports Med). So a finisher only while the week is under the cap.
 */
export const HIIT_PER_WEEK = 3;
export function finisherAllowed(hiitThisWeek: number, hard = false): boolean {
  return hiitThisWeek < HIIT_PER_WEEK + (hard ? 1 : 0);
}

export function rulesFor(goal: BodyGoal | null | undefined, intensity: Intensity = 'normal'): BodyGoalRules {
  const r = rulesForGoal(goal);
  return intensity === 'hard' ? { ...r, extraAccessorySets: r.extraAccessorySets + 1 } : r;
}

function rulesForGoal(goal: BodyGoal | null | undefined): BodyGoalRules {
  return BODY_GOAL_RULES[goal ?? 'general'] ?? BODY_GOAL_RULES.general;
}

/** Rest after the general goal's factor, rounded to 5 s. */
export function adjustRest(seconds: number, rules: BodyGoalRules): number {
  if (rules.restFactor === 1) return seconds;
  return Math.max(MIN_REST, Math.round((seconds * rules.restFactor) / 5) * 5);
}

/** Accessory sets after the general goal. */
export function adjustSets(sets: number, rules: BodyGoalRules): number {
  return Math.min(MAX_ACCESSORY_SETS, sets + rules.extraAccessorySets);
}

/**
 * Picks `count` extras from a pool (pure): the least recently done first,
 * skipping exercises already in the workout.
 */
export function pickExtras<T extends { exercise_id: string; sort_order: number }>(
  pool: T[], count: number, taken: Set<string>, lastDone: Map<string, number>,
): T[] {
  return pool
    .filter((p) => !taken.has(p.exercise_id))
    .sort((a, b) => (lastDone.get(a.exercise_id) ?? -1) - (lastDone.get(b.exercise_id) ?? -1) || a.sort_order - b.sort_order)
    .slice(0, Math.max(0, count));
}

// ── Loaded exercises (double progression) ───────────────────────────────────

/** Rounds a weight to the exercise's step (2.5 kg on a barbell, 1 kg per dumbbell). */
export function roundToStep(kg: number, step: number): number {
  return Math.round(Math.round(kg / step) * step * 10) / 10;
}

/**
 * Next session of a weighted exercise (pure), by double progression:
 *  - first time: the start weight, reps at the bottom of the range;
 *  - every set reached the top of the range and it did not feel hard: one step
 *    more weight, reps back to the bottom;
 *  - any set fell under the bottom of the range and it felt hard: one step less;
 *  - otherwise the same weight, aiming one rep above last time's best (two when
 *    it felt easy), inside the range.
 */
export function nextLoad(o: {
  last: { weight: number | null; reps: number[] } | null;
  feltEasy: boolean; feltHard: boolean;
  range: { target_min: number; target_max: number };
  start: number; step: number;
}): { weight: number; reps: number } {
  const { target_min: min, target_max: max } = o.range;
  if (!o.last || o.last.weight === null || o.last.reps.length === 0) return { weight: o.start, reps: min };
  const w = o.last.weight;
  if (o.last.reps.every((r) => r >= max) && !o.feltHard) return { weight: roundToStep(w + o.step, o.step), reps: min };
  if (o.last.reps.some((r) => r < min) && o.feltHard) return { weight: Math.max(0, roundToStep(w - o.step, o.step)), reps: min };
  const best = Math.max(...o.last.reps);
  return { weight: w, reps: Math.min(max, Math.max(min, best + (o.feltEasy ? 2 : 1))) };
}

// ── Tabata ──────────────────────────────────────────────────────────────────

/** One Tabata block: 8 rounds of 20 s work and 10 s rest (4 minutes). */
export const TABATA = { rounds: 8, work: 20, rest: 10, betweenBlocks: 60 } as const;
export const TABATA_PER_WEEK = 1;

/** Blocks in a Tabata workout by session length (warm-up and cool-down around them). */
export function tabataBlocks(minutes: number): number {
  return minutes >= 60 ? 5 : minutes >= 45 ? 4 : 3;
}

const LEG_MUSCLES = new Set(['quads', 'glutes', 'hamstrings', 'calves']);
export const isLegs = (primaryMuscle: string) => LEG_MUSCLES.has(primaryMuscle);

/**
 * The exercises of a Tabata workout (pure): `blocks` different exercises,
 * least recently done first, alternating legs and the rest of the body so the
 * same muscles do not work twice in a row, with at least `legBlocks` for legs.
 */
export function planTabata<T extends { exercise_id: string; sort_order: number; muscle: string }>(
  pool: T[], blocks: number, legBlocks: number, lastDone: Map<string, number>,
): T[] {
  const order = (a: T, b: T) => (lastDone.get(a.exercise_id) ?? -1) - (lastDone.get(b.exercise_id) ?? -1) || a.sort_order - b.sort_order;
  const legs = pool.filter((p) => isLegs(p.muscle)).sort(order);
  const rest = pool.filter((p) => !isLegs(p.muscle)).sort(order);
  const nLegs = Math.min(legs.length, Math.max(legBlocks, Math.ceil(blocks / 2)), blocks);
  const pickedLegs = legs.slice(0, nLegs);
  const pickedRest = rest.slice(0, blocks - nLegs);
  // Fill up from either list when one runs short.
  const extra = [...legs.slice(nLegs), ...rest.slice(blocks - nLegs)].sort(order).slice(0, blocks - pickedLegs.length - pickedRest.length);
  const a = [...pickedLegs], b = [...pickedRest, ...extra];
  const out: T[] = [];
  while (a.length || b.length) {
    if (a.length) out.push(a.shift()!);
    if (b.length) out.push(b.shift()!);
  }
  return out.slice(0, blocks);
}

/** Whether Tabata is still open this week. */
export function tabataOpen(doneThisWeek: number): boolean {
  return doneThisWeek < TABATA_PER_WEEK;
}

// ── Duration estimate for the preview ───────────────────────────────────────

/** Rough minutes of a planned workout: ~3 s a rep, the seconds of a hold, rests, 1 min to set up each exercise. */
export function estimateMinutes(rows: { sets: number; planned: number; rest: number; measure: string; tabata?: boolean }[]): number {
  let secs = 0;
  rows.forEach((r, i) => {
    if (r.tabata) { secs += r.sets * (TABATA.work + TABATA.rest) + (i < rows.length - 1 ? TABATA.betweenBlocks : 0); return; }
    const perSide = r.measure.endsWith('per_side') ? 2 : 1;
    const work = r.measure.startsWith('seconds') ? r.planned : r.planned * 3;
    secs += r.sets * work * perSide + Math.max(0, r.sets - 1) * r.rest + 60;
  });
  return Math.max(1, Math.round(secs / 60));
}

/** Weighted exercises whose kg is per hand (a pair of dumbbells, or one arm at a time). */
export const PER_HAND = new Set([
  'dumbbell_bench_press', 'incline_dumbbell_press', 'dumbbell_floor_press', 'dumbbell_fly', 'dumbbell_shoulder_press',
  'lateral_raise', 'reverse_fly', 'dumbbell_curl', 'hammer_curl', 'dumbbell_rdl', 'walking_lunge_db',
  'db_bulgarian_split_squat', 'dumbbell_row',
]);

/** Today's pick cookie, "<variant>|<YYYY-MM-DD>": only valid on that day. */
export function parseVariantCookie(value: string | undefined, today: string): Variant | null {
  if (!value) return null;
  const [v, day] = value.split('|');
  return day === today && isVariant(v) ? v : null;
}

/**
 * The mixed style holds both kinds (pure): when today's accessories came out
 * all bodyweight (or all weights) and the other kind is open, the last pick is
 * swapped for the best option of the other kind, from the same goal if it can.
 */
export function balanceMixed<T extends { key: string; goal: string }>(chosen: T[], options: T[], categoryOf: (o: T) => string): T[] {
  if (chosen.length < 2) return chosen;
  let out = [...chosen];
  for (const want of ['gym', 'calisthenics']) {
    if (out.some((o) => categoryOf(o) === want)) continue;
    const i = out.length - 1;
    const free = options.filter((o) => categoryOf(o) === want && !out.some((x) => x.key === o.key));
    const alt = free.find((o) => o.goal === out[i].goal) ?? free[0];
    if (alt) out = out.map((o, j) => (j === i ? alt : o));
  }
  return out;
}
