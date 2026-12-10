/**
 * Checks an AI-proposed workout against hard limits before anything is saved.
 *
 * The AI generator never invents a workout from scratch: the rules generator
 * first decides what is allowed today (goals in rotation, stage exercises that
 * fit the place's equipment, no frozen body areas, no muscles resting before
 * an attempt, the short version). Those rows are the candidates. The AI may
 * only pick from them, reorder them and tune sets and reps inside each
 * stage's range. Anything outside that is rejected and the rules plan is used.
 *
 * Pure: no database, no network. Unit-tested in test/generator.test.ts.
 */

/** One exercise the AI may use, with the limits the rules allow for it. */
export type Candidate = {
  exerciseId: string;
  /** Stage range for the planned value per set (reps or seconds). */
  min: number;
  max: number;
  /** Sets the stage allows today (already lowered by the rules when needed). */
  maxSets: number;
  /** What the rules generator planned, used for the volume cap. */
  rulesSets: number;
  rulesValue: number;
};

export type AiRow = { exercise_id: string; sets: number; value: number };
export type AiPlan = { rows: AiRow[]; explanation: string };

/** Total volume may grow at most this much over the rules plan (framework: max weekly volume increase). */
export const MAX_VOLUME_INCREASE = 0.10;
export const MAX_EXPLANATION_CHARS = 280;

export type Validated =
  | { ok: true; rows: { exerciseId: string; sets: number; value: number }[]; explanation: string }
  | { ok: false; reason: string };

export function volume(rows: { sets: number; value: number }[]) {
  return rows.reduce((sum, r) => sum + r.sets * r.value, 0);
}

export function validateAiPlan(plan: AiPlan, candidates: Candidate[]): Validated {
  const byId = new Map(candidates.map((c) => [c.exerciseId, c]));
  if (!Array.isArray(plan.rows) || plan.rows.length === 0) return { ok: false, reason: 'empty' };
  if (plan.rows.length > candidates.length) return { ok: false, reason: 'too_many_exercises' };

  const seen = new Set<string>();
  for (const r of plan.rows) {
    const c = byId.get(r.exercise_id);
    if (!c) return { ok: false, reason: `unknown_exercise:${r.exercise_id}` };
    if (seen.has(r.exercise_id)) return { ok: false, reason: `duplicate:${r.exercise_id}` };
    seen.add(r.exercise_id);
    if (!Number.isInteger(r.sets) || r.sets < 1 || r.sets > c.maxSets) return { ok: false, reason: `sets:${r.exercise_id}` };
    if (!Number.isInteger(r.value) || r.value < c.min || r.value > c.max) return { ok: false, reason: `value:${r.exercise_id}` };
  }

  const cap = Math.ceil(volume(candidates.map((c) => ({ sets: c.rulesSets, value: c.rulesValue }))) * (1 + MAX_VOLUME_INCREASE));
  if (volume(plan.rows) > cap) return { ok: false, reason: 'volume' };

  const explanation = (plan.explanation ?? '').trim();
  if (explanation.length === 0 || explanation.length > MAX_EXPLANATION_CHARS) return { ok: false, reason: 'explanation' };
  // Plain text only: no links or markup in the line shown on Today.
  if (/https?:\/\/|<[a-z/]/i.test(explanation)) return { ok: false, reason: 'explanation_markup' };

  return {
    ok: true,
    rows: plan.rows.map((r) => ({ exerciseId: r.exercise_id, sets: r.sets, value: r.value })),
    explanation,
  };
}
