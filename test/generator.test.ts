import { describe, expect, it } from 'vitest';
import { validateAiPlan, type Candidate } from '@/lib/training/generator/validate';

const cands: Candidate[] = [
  { exerciseId: 'pullup', min: 3, max: 8, maxSets: 3, rulesSets: 3, rulesValue: 5 },
  { exerciseId: 'dip',    min: 5, max: 12, maxSets: 3, rulesSets: 3, rulesValue: 8 },
];
const ok = { rows: [{ exercise_id: 'dip', sets: 3, value: 8 }, { exercise_id: 'pullup', sets: 3, value: 5 }], explanation: 'Same as last time.' };

describe('validateAiPlan', () => {
  it('accepts a plan inside every limit, keeping its order', () => {
    const r = validateAiPlan(ok, cands);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.rows.map((x) => x.exerciseId)).toEqual(['dip', 'pullup']);
  });
  it('rejects unknown or duplicate exercises', () => {
    expect(validateAiPlan({ ...ok, rows: [{ exercise_id: 'muscleup', sets: 1, value: 1 }] }, cands)).toMatchObject({ ok: false });
    expect(validateAiPlan({ ...ok, rows: [ok.rows[0], ok.rows[0]] }, cands)).toMatchObject({ ok: false });
  });
  it('rejects values outside the stage range and too many sets', () => {
    expect(validateAiPlan({ ...ok, rows: [{ exercise_id: 'pullup', sets: 3, value: 9 }] }, cands)).toMatchObject({ ok: false, reason: 'value:pullup' });
    expect(validateAiPlan({ ...ok, rows: [{ exercise_id: 'pullup', sets: 4, value: 5 }] }, cands)).toMatchObject({ ok: false, reason: 'sets:pullup' });
    expect(validateAiPlan({ ...ok, rows: [{ exercise_id: 'pullup', sets: 2.5, value: 5 }] }, cands)).toMatchObject({ ok: false });
  });
  it('caps total volume at +10% over the rules plan', () => {
    // rules volume = 15 + 24 = 39 → cap 43
    expect(validateAiPlan({ ...ok, rows: [{ exercise_id: 'pullup', sets: 3, value: 6 }, { exercise_id: 'dip', sets: 3, value: 9 }] }, cands)).toMatchObject({ ok: false, reason: 'volume' });
    expect(validateAiPlan({ ...ok, rows: [{ exercise_id: 'pullup', sets: 3, value: 6 }, { exercise_id: 'dip', sets: 3, value: 8 }] }, cands).ok).toBe(true);
  });
  it('rejects empty plans and bad explanations', () => {
    expect(validateAiPlan({ ...ok, rows: [] }, cands)).toMatchObject({ ok: false, reason: 'empty' });
    expect(validateAiPlan({ ...ok, explanation: ' ' }, cands)).toMatchObject({ ok: false, reason: 'explanation' });
    expect(validateAiPlan({ ...ok, explanation: 'see https://x.y' }, cands)).toMatchObject({ ok: false, reason: 'explanation_markup' });
    expect(validateAiPlan({ ...ok, explanation: 'x'.repeat(281) }, cands)).toMatchObject({ ok: false });
  });
});
