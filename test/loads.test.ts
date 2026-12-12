import { describe, expect, it } from 'vitest';
import { bodyWeight, epley1RM, estimateStrength, estimateWeight, snapDown, stepWeight } from '@/lib/training/loads';

describe('strength from bodyweight work', () => {
  it('Epley, capped at 15 reps', () => {
    expect(epley1RM(100, 10)).toBeCloseTo(133.3, 1);
    expect(epley1RM(100, 40)).toBe(150);
  });
  it('an 80 kg athlete with 17 dips and 8 pull-ups', () => {
    const s = estimateStrength(80, new Map([['dip', 17], ['pullup', 8], ['incline_pushup', 8], ['bulgarian_split_squat', 6]]));
    expect(s.dip).toBeCloseTo(114, 0);
    expect(s.push).toBeCloseTo(62.7, 0);          // from the dips, more than the incline push-ups say
    expect(s.pull).toBeCloseTo(96.3, 0);
    expect(s.legs).toBeGreaterThan(60);
    // Dumbbell bench for 12, per hand: about 15 kg; dumbbell row for 8: about 18 kg.
    expect(estimateWeight('dumbbell_bench_press', 12, s)!).toBeGreaterThan(13);
    expect(estimateWeight('dumbbell_bench_press', 12, s)!).toBeLessThan(17);
    expect(estimateWeight('dumbbell_row', 8, s)!).toBeGreaterThan(16);
    expect(estimateWeight('dumbbell_row', 8, s)!).toBeLessThan(20);
  });
  it('falls back to novice levels when nothing is known', () => {
    const s = estimateStrength(70, new Map());
    expect(s.push).toBe(35);
    expect(estimateWeight('lateral_raise', 12, s)!).toBeLessThan(3);
  });
  it('unknown exercises get no estimate', () => {
    expect(estimateWeight('pullup', 8, { pull: 90 })).toBeNull();
  });
});

describe('owned weights', () => {
  it('snaps down to what the user owns, or the lightest', () => {
    expect(snapDown(14.7, [5, 10, 12.5, 20], 1)).toBe(12.5);
    expect(snapDown(3, [5, 10], 1)).toBe(5);
    expect(snapDown(14.7, [], 2.5)).toBe(12.5);
    expect(snapDown(12, [], 2.5, 20)).toBe(20);
  });
  it('steps between owned weights', () => {
    expect(stepWeight(10, 1, [5, 10, 12.5], 1)).toBe(12.5);
    expect(stepWeight(12.5, 1, [5, 10, 12.5], 1)).toBe(12.5);
    expect(stepWeight(10, -1, [5, 10, 12.5], 1)).toBe(5);
    expect(stepWeight(10, 1, [], 2.5)).toBe(12.5);
  });
  it('body weight from the profile, else height, else 75', () => {
    expect(bodyWeight(82, 1.8)).toEqual({ kg: 82, known: true });
    expect(bodyWeight(null, 1.8)).toEqual({ kg: 75, known: false });
    expect(bodyWeight(null, null)).toEqual({ kg: 75, known: false });
  });
});
