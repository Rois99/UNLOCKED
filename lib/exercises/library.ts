/**
 * The exercise library: for any exercise id, the explanation the workout
 * screens show (muscles and their jobs, steps, mistakes, cues, breathing),
 * in the user's language. Static content in code, so it works the moment it
 * deploys, with no database migration.
 */
import type { Locale } from '@/lib/i18n/dictionaries';
import { MUSCLES, musclesOf, type Levels, type Muscle } from '@/lib/training/muscles';
import { PULL } from './content/pull';
import { DIPS } from './content/dips';
import { PUSH } from './content/push';
import { LEGS } from './content/legs';
import type { Info, Role } from './content/types';
import { jobOf, l, MUSCLE_NAME, type L, type Pattern } from './muscles';
import { demoFor } from './demos';

export const INFO: Record<string, Info> = { ...PULL, ...DIPS, ...PUSH, ...LEGS };

export type MuscleLine = { m: Muscle; role: Role; name: string; latin: string; job: string };

/** One exercise, ready to show: plain strings in one language. */
export type ExerciseGuide = {
  id:        string;
  intro:     string;
  muscles:   MuscleLine[];
  steps:     string[];
  mistakes:  { what: string; fix: string }[];
  cues:      { title: string; text: string }[];
  breath:    string;
  tempo:     [number, number, number] | null;
  /** Muscle → 4 primary, 2 secondary, 1 stabilizer, for the body map. */
  levels:    Partial<Levels>;
  primary:   Muscle[];
};

export type DbExercise = {
  id: string; primary_muscle?: string | null; secondary_muscles?: string[] | null;
  measure_type?: string | null; standard?: string | null; standard_he?: string | null; tips?: string | null;
};

const PATTERN_OF: Record<string, Pattern> = {
  lats: 'vpull', upper_back: 'hang', biceps: 'vpull', forearms: 'hang', triceps: 'dip', chest: 'push',
  front_shoulder: 'vpush', shoulders: 'vpush', abs: 'compress', core: 'plank', obliques: 'compress',
  glutes: 'bridge', hamstrings: 'bridge', quads: 'squat', calves: 'calf',
};

/** A guide built only from the database row, for an exercise added later. */
function fromDb(row: DbExercise): Info {
  const pattern = PATTERN_OF[row.primary_muscle ?? ''] ?? 'squat';
  const prim = musclesOf(row.primary_muscle ?? '');
  const sec = (row.secondary_muscles ?? []).flatMap(musclesOf).filter((m) => !prim.includes(m));
  const standard = l(row.standard_he || row.standard || '', row.standard || '');
  const tip = l(row.tips || '', row.tips || '');
  return {
    pattern,
    intro: standard,
    muscles: [...prim.map((m) => [m, 'primary'] as [Muscle, Role]), ...sec.map((m) => [m, 'secondary'] as [Muscle, Role]), ['abs', 'stabilizer']],
    steps: [
      l('היכנס לתנוחת ההתחלה, גוף יציב.', 'Get into the start position, body steady.'),
      l('בצע את התנועה לאט ובשליטה.', 'Move slowly and with control.'),
      standard,
      l('חזור לנקודת ההתחלה ונשום.', 'Return to the start and breathe.'),
    ],
    mistakes: [[l('מהירות על חשבון טכניקה', 'Speed over form'), l('האט. חזרה נקייה שווה יותר משתי חזרות חפוזות.', 'Slow down. One clean rep beats two rushed ones.')]],
    cues: [
      [l('שליטה', 'Control'), l('כל חזרה לאט ונקי.', 'Every rep slow and clean.')],
      [l('טווח מלא', 'Full range'), l('מההתחלה ועד הסוף.', 'From start to finish.')],
      [l('טיפ', 'Tip'), tip.en ? tip : l('נשום בכל חזרה.', 'Breathe every rep.')],
    ],
    breath: l('נשוף במאמץ, שאף בחזרה.', 'Breathe out on the effort, in on the return.'),
  };
}

const pick = (x: L, locale: Locale) => (locale === 'he' ? x.he || x.en : x.en || x.he);
const LEVEL: Record<Role, number> = { primary: 4, secondary: 2, stabilizer: 1 };

export function guideFor(id: string, locale: Locale, row?: DbExercise): ExerciseGuide {
  const info = INFO[id] ?? fromDb(row ?? { id });
  const demo = demoFor(id, { primary: row?.primary_muscle, measure: row?.measure_type });
  const levels: Partial<Levels> = {};
  for (const [m, role] of info.muscles) levels[m] = Math.max(levels[m] ?? 0, LEVEL[role]);
  return {
    id,
    intro: pick(info.intro, locale),
    muscles: info.muscles.map(([m, role, job]) => ({
      m, role, name: pick(MUSCLE_NAME[m], locale), latin: MUSCLE_NAME[m].latin, job: pick(job ?? jobOf(m, info.pattern), locale),
    })),
    steps: info.steps.map((s) => pick(s, locale)),
    mistakes: info.mistakes.map(([w, f]) => ({ what: pick(w, locale), fix: pick(f, locale) })),
    cues: info.cues.map(([t, x]) => ({ title: pick(t, locale), text: pick(x, locale) })),
    breath: pick(info.breath, locale),
    tempo: demo.tempo,
    levels,
    primary: info.muscles.filter(([, r]) => r === 'primary').map(([m]) => m),
  };
}

/** Muscles a whole workout lights up, strongest role wins. */
export function workoutLevels(guides: ExerciseGuide[]): Partial<Levels> {
  const out: Partial<Levels> = {};
  for (const g of guides) for (const m of MUSCLES) {
    const v = g.levels[m];
    if (v) out[m] = Math.max(out[m] ?? 0, v);
  }
  return out;
}

export function muscleName(m: Muscle, locale: Locale): string {
  return pick(MUSCLE_NAME[m], locale);
}
