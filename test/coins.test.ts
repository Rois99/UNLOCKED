import { describe, expect, it } from 'vitest';
import { completionBonus, earnsBonus, owedAwards, periodMax, weekReward } from '@/lib/coins/rules';
import { canPause, periodState } from '@/lib/training/periodRules';

describe('embers', () => {
  it('pays more per week for a longer commitment', () => {
    expect(weekReward(4)).toBe(20);
    expect(weekReward(12)).toBe(40);
    expect(weekReward(12)).toBeGreaterThan(weekReward(8));
    expect(periodMax(8)).toBe(30 * 8 + completionBonus(8));
  });

  it('owes each saved week once, with stable refs', () => {
    const a = owedAwards([{ id: 'p1', weeks: 4, saved: 2, closed: false }]);
    expect(a.map((x) => x.ref)).toEqual(['welcome', 'period:p1:week:1', 'period:p1:week:2']);
    const b = owedAwards([{ id: 'p1', weeks: 4, saved: 3, closed: false }]);
    expect(b.map((x) => x.ref)).toContain('period:p1:week:2');
    expect(b).toHaveLength(4);
  });

  it('pays the completion bonus only with 75% of the weeks kept', () => {
    expect(earnsBonus(6, 8)).toBe(true);
    expect(earnsBonus(5, 8)).toBe(false);
    const done = owedAwards([{ id: 'p', weeks: 8, saved: 6, closed: true }]);
    expect(done.find((x) => x.reason === 'period')?.amount).toBe(completionBonus(8));
    const short = owedAwards([{ id: 'p', weeks: 8, saved: 5, closed: true }]);
    expect(short.some((x) => x.reason === 'period')).toBe(false);
  });

  it('bought pause days widen the pause allowance', () => {
    const period = { startedOn: '2026-12-06', weeks: 4, daysPerWeek: 3 };   // 4 weeks → 4 days
    const next = { startsOn: '2026-12-10', endsOn: '2026-12-14' };          // 5 days
    expect(canPause(period, [], next, '2026-12-10')).toBe(false);
    expect(canPause({ ...period, bonusPauseDays: 1 }, [], next, '2026-12-10')).toBe(true);
    const st = periodState({ ...period, bonusPauseDays: 2 }, [], [0], new Date(2026, 11, 10, 12));
    expect(st.pauseDaysLeft).toBe(6);
  });
});

import { lastKnown, startPoint } from '@/lib/training/startPoint';
describe('goal start point', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  it('suggests the recent number as is', () => {
    const k = lastKnown([{ finishedAt: '2026-12-01T10:00:00Z', best: 14 }, { finishedAt: '2026-12-05T10:00:00Z', best: 15 }]);
    expect(startPoint(k, now)).toMatchObject({ suggest: 15, reduced: false });
  });
  it('halves it after two months off', () => {
    const k = lastKnown([{ finishedAt: '2026-10-05T10:00:00Z', best: 15 }]);
    expect(startPoint(k, now)).toMatchObject({ suggest: 7, reduced: true });
  });
  it('knows nothing without history', () => {
    expect(startPoint(null, now).suggest).toBeNull();
  });
});
