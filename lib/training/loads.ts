/**
 * First-time weights for loaded exercises, estimated from what the user can
 * already do with their own body. Pure, unit-tested.
 *
 * The idea: every bodyweight exercise moves a known share of the body
 * (biomechanics studies), so reps of it give a one-rep max (1RM) of that
 * movement pattern through the Epley formula. Each weighted exercise is a
 * known fraction of one pattern's 1RM (common strength ratios). The working
 * weight for a set of R reps is the 1RM back through Epley, minus a margin
 * (2–3 reps in reserve, and the first time with a new tool), then snapped to
 * the dumbbells the user owns.
 *
 * Sources (summarised in the morning report):
 *  - Ebben et al. 2011, JSCR: push-up ≈ 64% of body mass, knees ≈ 49%,
 *    hands raised 30 cm ≈ 55%, feet raised 30 cm ≈ 70%.
 *  - Kikuchi & Nakazato 2017: push-ups and bench press at matched loads give
 *    similar strength gains (same pattern).
 *  - Saeterbakken et al. 2011: dumbbell bench 1RM ≈ 83% of barbell (both hands).
 *  - Pull-up and dip move ≈ 95% of body mass (forearms and hands stay on the bar);
 *    a squat moves ≈ 85% (shanks and feet stay put).
 *  - Epley: 1RM = w × (1 + reps / 30); unreliable past ~15 reps, so capped.
 */

export type Pattern = 'push' | 'dip' | 'pull' | 'legs';

/** Share of body mass each bodyweight exercise moves, and its pattern. Unilateral ones count double. */
export const BODYWEIGHT_SHARE: Record<string, { pattern: Pattern; share: number }> = {
  pushup: { pattern: 'push', share: 0.64 }, wide_pushup: { pattern: 'push', share: 0.64 }, diamond_pushup: { pattern: 'push', share: 0.64 },
  knee_pushup: { pattern: 'push', share: 0.49 }, incline_pushup: { pattern: 'push', share: 0.5 }, decline_pushup: { pattern: 'push', share: 0.7 },
  dip: { pattern: 'dip', share: 0.95 }, straight_bar_dip: { pattern: 'dip', share: 0.95 }, ring_dip: { pattern: 'dip', share: 0.95 },
  bench_dip: { pattern: 'dip', share: 0.6 },
  pullup: { pattern: 'pull', share: 0.95 }, chinup: { pattern: 'pull', share: 0.95 }, wide_pullup: { pattern: 'pull', share: 0.95 },
  commando_pullup: { pattern: 'pull', share: 0.95 }, chest_to_bar_pullup: { pattern: 'pull', share: 1.0 }, australian_row: { pattern: 'pull', share: 0.55 },
  bodyweight_squat: { pattern: 'legs', share: 0.85 }, box_squat: { pattern: 'legs', share: 0.8 }, jump_squat: { pattern: 'legs', share: 0.95 },
  reverse_lunge: { pattern: 'legs', share: 1.1 }, bulgarian_split_squat: { pattern: 'legs', share: 1.45 },
  box_pistol: { pattern: 'legs', share: 1.5 }, shrimp_squat: { pattern: 'legs', share: 1.6 },
};

/** Epley is unreliable past ~15 reps. */
const MAX_REPS = 15;
export const epley1RM = (load: number, reps: number) => load * (1 + Math.min(reps, MAX_REPS) / 30);
export const fromEpley = (oneRM: number, reps: number) => oneRM / (1 + reps / 30);

/**
 * 1RM of each pattern as "external load", in the units its weighted exercises use:
 *  - push: barbell bench press 1RM (a push-up 1RM, Kikuchi & Nakazato)
 *  - dip, pull: body + added weight the user could move once
 *  - legs: barbell squat 1RM on top of the body (system 1RM minus the body's 85%)
 */
export type Strength = Partial<Record<Pattern, number>>;

export function estimateStrength(bodyKg: number, bestReps: Map<string, number>): Strength {
  const out: Strength = {};
  for (const [id, reps] of bestReps) {
    const s = BODYWEIGHT_SHARE[id];
    if (!s || reps <= 0) continue;
    let rm = epley1RM(bodyKg * s.share, reps);
    if (s.pattern === 'legs') rm = Math.max(0, rm - bodyKg * 0.85);
    out[s.pattern] = Math.max(out[s.pattern] ?? 0, rm);
  }
  // A pattern never trained borrows from another, conservatively, else a novice level.
  // Dips predict pressing strength well; an easy push-up variant (incline) under-reads it.
  if (out.dip) out.push = Math.max(out.push ?? 0, out.dip * 0.55);
  out.push ??= bodyKg * 0.5;
  out.dip ??= out.push * 1.6;
  out.pull ??= bodyKg;
  // Bodyweight squat reps under-read leg strength (anyone can squat their body), so never below a novice level.
  out.legs = Math.max(out.legs ?? 0, bodyKg * 0.45);
  return out;
}

/**
 * Each weighted exercise as a share of its pattern's 1RM (per hand for a pair
 * of dumbbells, or for one arm). Placeholder ratios from common strength
 * standards; the coach can tune them.
 */
export const LOAD_RATIO: Record<string, { pattern: Pattern; ratio: number }> = {
  barbell_bench_press: { pattern: 'push', ratio: 1 },
  dumbbell_bench_press: { pattern: 'push', ratio: 0.41 },     // 83% split over two hands (Saeterbakken)
  dumbbell_floor_press: { pattern: 'push', ratio: 0.38 },
  incline_dumbbell_press: { pattern: 'push', ratio: 0.34 },
  dumbbell_fly: { pattern: 'push', ratio: 0.16 },
  overhead_press: { pattern: 'push', ratio: 0.62 },
  dumbbell_shoulder_press: { pattern: 'push', ratio: 0.26 },
  lateral_raise: { pattern: 'push', ratio: 0.08 },
  close_grip_bench_press: { pattern: 'push', ratio: 0.88 },
  overhead_triceps_extension: { pattern: 'dip', ratio: 0.13 },
  barbell_row: { pattern: 'pull', ratio: 0.55 },
  dumbbell_row: { pattern: 'pull', ratio: 0.3 },
  dumbbell_pullover: { pattern: 'pull', ratio: 0.17 },
  reverse_fly: { pattern: 'pull', ratio: 0.06 },
  dumbbell_curl: { pattern: 'pull', ratio: 0.12 },
  hammer_curl: { pattern: 'pull', ratio: 0.13 },
  back_squat: { pattern: 'legs', ratio: 1 },
  goblet_squat: { pattern: 'legs', ratio: 0.45 },
  dumbbell_rdl: { pattern: 'legs', ratio: 0.4 },
  romanian_deadlift: { pattern: 'legs', ratio: 0.85 },
  deadlift: { pattern: 'legs', ratio: 1.2 },
  walking_lunge_db: { pattern: 'legs', ratio: 0.22 },
  db_bulgarian_split_squat: { pattern: 'legs', ratio: 0.2 },
  db_hip_thrust: { pattern: 'legs', ratio: 0.6 },
  hip_thrust: { pattern: 'legs', ratio: 1.1 },
  kettlebell_swing: { pattern: 'legs', ratio: 0.35 },
};

/** Share of the Epley weight used the first time: leaves 2–3 reps in reserve with a new tool. */
export const FIRST_TIME_MARGIN = 0.8;

/** Working weight (kg) for `reps` of an exercise, before snapping to the user's weights. */
export function estimateWeight(exerciseId: string, reps: number, strength: Strength): number | null {
  const r = LOAD_RATIO[exerciseId];
  const rm = r ? strength[r.pattern] : undefined;
  if (!r || rm === undefined) return null;
  return fromEpley(rm * r.ratio, reps) * FIRST_TIME_MARGIN;
}

/**
 * The heaviest owned weight at or under `kg`; the lightest owned one when all
 * are heavier. With nothing owned listed: rounded down to the step (a barbell
 * never under its empty 20 kg bar).
 */
export function snapDown(kg: number, owned: number[], step: number, minimum = 0): number {
  const list = [...new Set(owned)].filter((w) => w > 0).sort((a, b) => a - b);
  if (list.length > 0) return [...list].reverse().find((w) => w <= kg + 1e-9) ?? list[0];
  return Math.max(minimum, Math.floor(kg / step + 1e-9) * step);
}

/** One step heavier or lighter among the owned weights (or by the step when none are listed). */
export function stepWeight(kg: number, dir: 1 | -1, owned: number[], step: number, minimum = 0): number {
  const list = [...new Set(owned)].filter((w) => w > 0).sort((a, b) => a - b);
  if (list.length > 0) {
    if (dir === 1) return list.find((w) => w > kg + 1e-9) ?? list[list.length - 1];
    return [...list].reverse().find((w) => w < kg - 1e-9) ?? list[0];
  }
  return Math.max(minimum, Math.round((kg + dir * step) * 10) / 10);
}

/** Body weight to plan with: the profile's, else from height at BMI 23, else 75 kg. */
export function bodyWeight(weightKg: number | null | undefined, heightM: number | null | undefined): { kg: number; known: boolean } {
  if (weightKg && weightKg > 25 && weightKg < 300) return { kg: weightKg, known: true };
  if (heightM && heightM > 1.2 && heightM < 2.3) return { kg: Math.round(23 * heightM * heightM), known: false };
  return { kg: 75, known: false };
}

/** Which owned weights an exercise uses. */
export function ownedFor(equipment: string[], inv: { dumbbells: number[]; kettlebells: number[] }): number[] {
  if (equipment.includes('kettlebell')) return inv.kettlebells;
  if (equipment.includes('dumbbells')) return inv.dumbbells;
  return [];
}

/** Common fixed dumbbell and kettlebell sizes, for the settings picker. */
export const DUMBBELL_SIZES = [1, 2, 2.5, 3, 4, 5, 6, 7, 7.5, 8, 9, 10, 12, 12.5, 14, 15, 16, 17.5, 18, 20, 22.5, 24, 25, 27.5, 30, 32.5, 35, 40];
export const KETTLEBELL_SIZES = [4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 40];
