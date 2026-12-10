/**
 * The muscle map on Progress: how hard each muscle group worked recently,
 * from the sets the user logged. Pure functions, unit-testable.
 *
 * Each logged set adds load to the exercise's primary muscle (1) and its
 * secondary muscles (0.5). Load fades with a half-life of 1.5 days, so the
 * map shows what is still "warm" at a given moment.
 */
import type { BodyArea } from '@/types';

export const MUSCLES = [
  'lats', 'biceps', 'forearms', 'rdelts', 'traps', 'chest', 'triceps', 'delts',
  'abs', 'obliques', 'lowback', 'glutes', 'quads', 'hams', 'calves',
] as const;
export type Muscle = (typeof MUSCLES)[number];
export type Levels = Record<Muscle, number>;   // 0 (rest) … 4 (worked hard)

/** The exercise table's muscle names → the figure's muscle groups. */
const FROM_DB: Record<string, Muscle[]> = {
  lats: ['lats'], upper_back: ['traps', 'rdelts'], biceps: ['biceps'], forearms: ['forearms'],
  chest: ['chest'], triceps: ['triceps'], front_shoulder: ['delts'], shoulders: ['delts'],
  core: ['abs', 'obliques'], abs: ['abs'], obliques: ['obliques'], lower_back: ['lowback'],
  glutes: ['glutes'], quads: ['quads'], hamstrings: ['hams'], calves: ['calves'],
};

export function musclesOf(dbName: string): Muscle[] {
  return FROM_DB[dbName] ?? [];
}

/** Frozen body areas → the figure's parts drawn frozen. */
export const FROZEN_PARTS: Record<BodyArea, string[]> = {
  wrist:      ['foreL', 'foreR', 'foreBL', 'foreBR'],
  elbow:      ['bicL', 'bicR', 'triL', 'triR'],
  shoulder:   ['deltL', 'deltR', 'rdeltL', 'rdeltR'],
  neck:       ['trapsF', 'trapsB'],
  lower_back: ['lowback'],
  hip:        ['gluteL', 'gluteR'],
  knee:       ['quadL', 'quadR', 'hamL', 'hamR'],
  ankle:      ['shinL', 'shinR', 'calfL', 'calfR'],
};

export type LoggedSet = { loggedAt: string; primary: string; secondary: string[] };

const HALF_LIFE_H = 36;
/** Load (in "fresh set" units) at which a muscle reaches each level. */
const THRESHOLDS = [0.6, 2, 4, 7];

/** Levels per muscle at time `at`, counting only sets logged before it. */
export function muscleLevels(sets: LoggedSet[], at: Date): Levels {
  const load = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  const t = at.getTime();
  for (const s of sets) {
    const age = (t - Date.parse(s.loggedAt)) / 3_600_000;
    if (age < 0) continue;
    const w = Math.pow(0.5, age / HALF_LIFE_H);
    if (w < 0.02) continue;
    for (const m of musclesOf(s.primary)) load[m] += w;
    for (const sec of s.secondary) for (const m of musclesOf(sec)) load[m] += 0.5 * w;
  }
  return Object.fromEntries(MUSCLES.map((m) => [m, THRESHOLDS.filter((x) => load[m] >= x).length])) as Levels;
}

/** Muscles at the top level and those left at rest, for the one-line insight. */
export function summarize(levels: Levels): { worked: Muscle[]; idle: Muscle[] } {
  const max = Math.max(...MUSCLES.map((m) => levels[m]));
  if (max === 0) return { worked: [], idle: [...MUSCLES] };
  const worked = MUSCLES.filter((m) => levels[m] === max);
  const idle   = MUSCLES.filter((m) => levels[m] === 0);
  return { worked, idle };
}
