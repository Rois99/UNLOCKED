import { describe, expect, it } from 'vitest';
import { rankExtras, setsByPattern, weeklyTarget, weightsPattern } from '@/lib/training/extra';

const base = { goalPatterns: new Set(['pull', 'push'] as const), bodyGoal: null, tabataThisWeek: 1, weightsHere: false };

describe('extra workout', () => {
  it('counts sets by pattern', () => {
    const m = setsByPattern([{ muscle: 'lats', sets: 5 }, { muscle: 'biceps', sets: 3 }, { muscle: 'quads', sets: 2 }]);
    expect(m.get('pull')).toBe(8);
    expect(m.get('legs')).toBe(2);
  });

  it('recommends the pattern furthest behind, not one trained hard today', () => {
    const week = new Map([['pull', 12], ['push', 4], ['legs', 0]] as const);
    const today = new Map([['legs', 0], ['push', 0]] as const);
    const r = rankExtras({ ...base, week: new Map(week), today: new Map(today) });
    expect(r[0].kind).toBe('legs');
    expect(r[0].recommended).toBe(true);
    const r2 = rankExtras({ ...base, week: new Map(week), today: new Map([['legs', 6]] as const) });
    expect(r2[0].kind).not.toBe('legs');
  });

  it('keeps the next workout focus fresh', () => {
    const r = rankExtras({ ...base, week: new Map(), today: new Map(), next: ['legs'] });
    expect(r[0].kind).not.toBe('legs');
  });

  it('pushes Tabata for weight loss when not done this week', () => {
    const week = new Map([['pull', 14], ['push', 14], ['legs', 18], ['core', 6]] as const);
    const r = rankExtras({ ...base, bodyGoal: 'lose_weight', tabataThisWeek: 0, week: new Map(week), today: new Map() });
    expect(r[0].kind).toBe('tabata');
  });

  it('targets grow with goals and body goal', () => {
    expect(weeklyTarget('pull', true, null)).toBeGreaterThan(weeklyTarget('pull', false, null));
    expect(weeklyTarget('legs', false, 'lose_weight')).toBeGreaterThan(weeklyTarget('legs', false, null));
    expect(weightsPattern(new Map([['pull', 2], ['push', 10]] as const), new Map(), new Set())).toBe('pull');
    expect(weightsPattern(new Map([['pull', 2], ['push', 10]] as const), new Map(), new Set(), ['pull'])).toBe('push');
  });
});
