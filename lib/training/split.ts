/**
 * Weekly split (pure). Instead of every workout holding every goal, each day
 * has a focus: the focus goals get more sets and the accessories, the rest is
 * kept short or waits for its own day.
 *
 * Research behind the numbers:
 *  - Weekly sets per muscle drive growth (about 10-20 hard sets a week;
 *    Schoenfeld, Ogborn & Krieger 2017, J Sports Sci).
 *  - Training a muscle twice a week beats once at the same volume
 *    (Schoenfeld, Ogborn & Krieger 2016, Sports Med); with the volume equal,
 *    full body and split routines give similar results.
 *  - Skills (pull-ups, dips) improve with frequent practice, so in the
 *    full-body split every goal still shows up, short, on its off days.
 */

export const SPLITS = ['auto', 'full', 'upper_lower', 'ppl'] as const;
export type Split = (typeof SPLITS)[number];
export type ConcreteSplit = Exclude<Split, 'auto'>;
export const isSplit = (v: unknown): v is Split => typeof v === 'string' && (SPLITS as readonly string[]).includes(v);

export type Pattern = 'push' | 'pull' | 'legs' | 'core';
export type DayType = 'pull' | 'push' | 'legs' | 'upper' | 'lower';

const PATTERN_OF_MUSCLE: Record<string, Pattern> = {
  chest: 'push', triceps: 'push', front_shoulder: 'push', shoulders: 'push', side_shoulder: 'push',
  lats: 'pull', upper_back: 'pull', biceps: 'pull', forearms: 'pull', rear_shoulder: 'pull', lower_back: 'pull',
  quads: 'legs', glutes: 'legs', hamstrings: 'legs', calves: 'legs', adductors: 'legs',
  abs: 'core', obliques: 'core', core: 'core',
};
export function patternOf(muscle: string | null | undefined): Pattern {
  return PATTERN_OF_MUSCLE[muscle ?? ''] ?? 'core';
}

/** The split for a number of training days: few days → full body, 4 → upper/lower, 5+ → push/pull/legs. */
export function resolveSplit(pref: Split, daysPerWeek: number): ConcreteSplit {
  if (pref !== 'auto') return pref;
  if (daysPerWeek >= 5) return 'ppl';
  if (daysPerWeek === 4) return 'upper_lower';
  return 'full';
}

const DAY_PATTERNS: Record<DayType, Pattern[]> = {
  pull: ['pull'], push: ['push'], legs: ['legs'],
  upper: ['push', 'pull'], lower: ['legs', 'core'],
};
export const dayPatterns = (d: DayType): Pattern[] => DAY_PATTERNS[d];

/**
 * The cycle of day types. Full body cycles the emphasis between the patterns
 * the user's goals have (pull, push, legs order, most important goal first);
 * a core-only user gets a pull/push cycle.
 */
export function cycleFor(split: ConcreteSplit, goals: { pattern: Pattern; priority: number }[]): DayType[] {
  if (split === 'upper_lower') return ['upper', 'lower'];
  if (split === 'ppl') return ['push', 'pull', 'legs'];
  const order: Pattern[] = [];
  for (const g of [...goals].sort((a, b) => a.priority - b.priority)) {
    if (g.pattern !== 'core' && !order.includes(g.pattern)) order.push(g.pattern);
  }
  return order.length > 0 ? (order as DayType[]) : ['pull', 'push'];
}

/** Today's day type: the next one in the cycle after this week's workouts. */
export function dayFor(cycle: DayType[], workoutsThisWeek: number): DayType {
  return cycle[workoutsThisWeek % cycle.length];
}

/** Most sets for a main exercise on its focus day (Roi: "why only 3 sets of pull-ups?"). */
export const FOCUS_MAX_SETS = 5;
/** Sets for a goal kept as practice on a day that is not its focus (full body). */
export const PRACTICE_SETS = 2;

export type DayRole = 'focus' | 'practice' | 'off';

/**
 * What a goal does today. Full body: focus goals train hard, the others are
 * short practice (frequency for skills). Upper/lower and push/pull/legs: goals
 * outside today's patterns wait for their day. Core goals ride along on
 * lower days, and on any full-body day as practice.
 */
export function goalRole(split: ConcreteSplit, day: DayType, pattern: Pattern): DayRole {
  const focus = dayPatterns(day).includes(pattern);
  if (focus) return 'focus';
  return split === 'full' ? 'practice' : 'off';
}

/** Sets for a main exercise by its role today. */
export function setsForRole(stageSets: number, role: DayRole, hard = false): number {
  if (role === 'focus') return Math.min(FOCUS_MAX_SETS + (hard ? 1 : 0), stageSets + (hard ? 3 : 2));
  if (role === 'practice') return Math.min(stageSets, PRACTICE_SETS + (hard ? 1 : 0));
  return 0;
}

/** Extra accessory slots on a split day: a focused day has room for more of the focus muscles. */
export function extraAccessorySlots(split: ConcreteSplit, mainsToday: number): number {
  const base = split === 'full' ? 1 : 2;
  // A day with few goal exercises (e.g. legs day, no leg goal) gets their room too.
  return base + Math.max(0, 2 - mainsToday);
}

/** Times a week each pattern gets a focus day, to show the user the week. */
export function focusPerWeek(cycle: DayType[], daysPerWeek: number): Map<Pattern, number> {
  const out = new Map<Pattern, number>();
  for (let i = 0; i < daysPerWeek; i++) for (const p of dayPatterns(cycle[i % cycle.length])) out.set(p, (out.get(p) ?? 0) + 1);
  return out;
}
