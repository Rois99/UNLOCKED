import { describe, expect, it } from 'vitest';
import { cycleFor, dayFor, extraAccessorySlots, focusPerWeek, goalRole, patternOf, resolveSplit, setsForRole } from '@/lib/training/split';

describe('weekly split', () => {
  it('picks the split by training days when automatic', () => {
    expect(resolveSplit('auto', 2)).toBe('full');
    expect(resolveSplit('auto', 3)).toBe('full');
    expect(resolveSplit('auto', 4)).toBe('upper_lower');
    expect(resolveSplit('auto', 6)).toBe('ppl');
    expect(resolveSplit('ppl', 3)).toBe('ppl');
  });

  it('maps muscles to patterns', () => {
    expect(patternOf('lats')).toBe('pull');
    expect(patternOf('triceps')).toBe('push');
    expect(patternOf('quads')).toBe('legs');
    expect(patternOf('abs')).toBe('core');
  });

  it('full body rotates the focus by goal priority', () => {
    const goals = [{ pattern: 'pull' as const, priority: 1 }, { pattern: 'legs' as const, priority: 2 }, { pattern: 'push' as const, priority: 3 }, { pattern: 'push' as const, priority: 4 }];
    const cycle = cycleFor('full', goals);
    expect(cycle).toEqual(['pull', 'legs', 'push']);
    expect([0, 1, 2, 3].map((n) => dayFor(cycle, n))).toEqual(['pull', 'legs', 'push', 'pull']);
    expect(cycleFor('full', [{ pattern: 'core', priority: 1 }])).toEqual(['pull', 'push']);
  });

  it('gives focus goals more sets, keeps others short or off', () => {
    expect(goalRole('full', 'pull', 'pull')).toBe('focus');
    expect(goalRole('full', 'pull', 'push')).toBe('practice');
    expect(goalRole('ppl', 'pull', 'push')).toBe('off');
    expect(goalRole('upper_lower', 'lower', 'core')).toBe('focus');
    expect(setsForRole(3, 'focus')).toBe(5);
    expect(setsForRole(4, 'focus')).toBe(5);
    expect(setsForRole(3, 'practice')).toBe(2);
  });

  it('leaves room for more support work on focused days', () => {
    expect(extraAccessorySlots('full', 3)).toBe(1);
    expect(extraAccessorySlots('ppl', 2)).toBe(2);
    expect(extraAccessorySlots('ppl', 0)).toBe(4);
  });

  it('upper/lower 4 days hits every pattern twice', () => {
    const w = focusPerWeek(cycleFor('upper_lower', []), 4);
    expect(w.get('push')).toBe(2);
    expect(w.get('pull')).toBe(2);
    expect(w.get('legs')).toBe(2);
  });
});
