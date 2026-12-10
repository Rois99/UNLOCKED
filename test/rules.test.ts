import { describe, expect, it } from 'vitest';
import {
  daysSince, goalFrequency, goalsForToday, nextAttemptAllowed, nextStage, parseLocationCookie, plannedSets,
  accessoryBudget, accessoryValue, pickAccessories, plannedValue, restedMuscles, shortSets, shouldAskImprovement, hasBackToBack, spreadDays, moveDay, suggestWeek, weekBalance,
} from '@/lib/training/rules';

const goals = [
  { key: 'pullups', priority: 1 }, { key: 'dips', priority: 2 },
  { key: 'pushups', priority: 3 }, { key: 'squats', priority: 4 },
];

describe('goalFrequency', () => {
  it('follows the framework sheet for 2–4 days', () => {
    expect([1, 2, 3, 4].map((p) => goalFrequency(3, p))).toEqual([3, 2, 2, 1]);
    expect([1, 2, 3, 4].map((p) => goalFrequency(4, p))).toEqual([4, 3, 2, 2]);
    expect([1, 2, 3, 4].map((p) => goalFrequency(2, p))).toEqual([2, 1, 1, 1]);
  });
});

describe('goalsForToday', () => {
  it('spreads a 3-day week so every goal gets its share', () => {
    const done = new Map<string, number>();
    const total = new Map<string, number>();
    for (let remaining = 3; remaining > 0; remaining--) {
      const today = goalsForToday(goals, 3, done, remaining);
      expect(today).toContain('pullups');            // primary in every workout
      for (const k of today) {
        done.set(k, (done.get(k) ?? 0) + 1);
        total.set(k, (total.get(k) ?? 0) + 1);
      }
    }
    expect(Object.fromEntries(total)).toEqual({ pullups: 3, dips: 2, pushups: 2, squats: 1 });
  });

  it('trains every goal in an extra workout beyond the plan', () => {
    expect(goalsForToday(goals, 3, new Map([['pullups', 3]]), 0)).toEqual(['pullups', 'dips', 'pushups', 'squats']);
  });

  it('never returns an empty workout', () => {
    const done = new Map(goals.map((g) => [g.key, 9]));
    expect(goalsForToday(goals, 3, done, 1)).toEqual(['pullups']);
  });
});

describe('feedback and short version', () => {
  it('drops a set only after two hard sessions in a row', () => {
    expect(plannedSets(4, 1)).toBe(4);
    expect(plannedSets(4, 2)).toBe(3);
    expect(plannedSets(1, 2)).toBe(1);
  });
  it('short version keeps at least one set', () => {
    expect(shortSets(3)).toBe(2);
    expect(shortSets(1)).toBe(1);
  });
});

describe('nextStage', () => {
  const stage = { target_min: 5, target_max: 8 };
  it('moves up after two sessions at the top', () => {
    expect(nextStage(2, [8, 8, 8], [8, 9, 8], stage, true)).toBe(3);
    expect(nextStage(2, [8, 8, 8], [8, 9, 8], stage, false)).toBe(2);
    expect(nextStage(2, [8, 8, 8], [7, 8, 8], stage, true)).toBe(2);
  });
  it('moves down after two sessions below the bottom', () => {
    expect(nextStage(2, [4, 5, 5], [3, 5, 6], stage, true)).toBe(1);
    expect(nextStage(1, [4, 5, 5], [3, 5, 6], stage, true)).toBe(1);
  });
});

describe('attempt rules', () => {
  it('rests the attempt muscles from three days before', () => {
    const rest = restedMuscles([
      { daysAway: 2, primary: 'lats', secondary: ['biceps'] },
      { daysAway: 5, primary: 'chest', secondary: [] },
    ]);
    expect([...rest].sort()).toEqual(['biceps', 'lats']);
  });
  it('allows the next attempt two weeks after the last one', () => {
    expect(nextAttemptAllowed('2026-12-25')).toBe('2027-01-08');
    expect(nextAttemptAllowed(null)).toBeNull();
  });
});

describe('helpers', () => {
  it('counts whole days since the last workout', () => {
    expect(daysSince('2026-11-01T10:00:00Z', new Date('2026-11-23T11:00:00Z'))).toBe(22);
    expect(daysSince(null)).toBeNull();
  });
  it('reads the place cookie only on its own day', () => {
    expect(parseLocationCookie('abc|2026-12-10', '2026-12-10')).toBe('abc');
    expect(parseLocationCookie('abc|2026-12-09', '2026-12-10')).toBeNull();
    expect(parseLocationCookie(undefined, '2026-12-10')).toBeNull();
  });
});

describe('shouldAskImprovement', () => {
  it('asks after workout 5, then every 10, at most 3 times', () => {
    expect(shouldAskImprovement(4, 0, false)).toBe(false);
    expect(shouldAskImprovement(5, 0, false)).toBe(true);
    expect(shouldAskImprovement(6, 1, false)).toBe(false);
    expect(shouldAskImprovement(15, 1, false)).toBe(true);
    expect(shouldAskImprovement(40, 3, false)).toBe(false);
    expect(shouldAskImprovement(5, 0, true)).toBe(false);
  });
});

describe('my week', () => {
  it('spots back-to-back days', () => {
    expect(hasBackToBack([0, 2, 4])).toBe(false);
    expect(hasBackToBack([0, 3, 4])).toBe(true);
  });
  it('spreads days evenly', () => {
    expect(spreadDays(3, [0, 1, 2, 3, 4, 5, 6])).toEqual([0, 3, 6]);
    expect(spreadDays(2, [4, 5, 6])).toEqual([4, 6]);
    expect(spreadDays(4, [5, 6])).toEqual([5, 6]);
  });
  it('moves today to another day', () => {
    expect(moveDay([0, 2, 4], 2, 3)).toEqual([0, 3, 4]);
  });
  it('suggests the rest of the week around what is done', () => {
    expect(suggestWeek([0], 2, 2)).toEqual([0, 2, 6]);
  });
  it('knows when there are fewer days than workouts', () => {
    expect(weekBalance(3, [0], 6, false)).toEqual({ owed: 2, daysLeft: 1, short: true });
    expect(weekBalance(3, [0], 4, false).short).toBe(false);
  });
});

describe('plannedValue', () => {
  const top = { target_min: 1, target_max: 5 };
  const mid = { target_min: 3, target_max: 6 };
  it('starts the first workout from the opening-check number', () => {
    expect(plannedValue({ last: null, feltEasy: false, baseline: 15, stage: top, isTop: true })).toBe(10);
    expect(plannedValue({ last: null, feltEasy: false, baseline: 20, stage: { target_min: 1, target_max: 8 }, isTop: true })).toBe(13);
  });
  it('falls back to the stage minimum without a number', () => {
    expect(plannedValue({ last: null, feltEasy: false, baseline: null, stage: top, isTop: true })).toBe(1);
    expect(plannedValue({ last: null, feltEasy: false, baseline: 0, stage: mid, isTop: false })).toBe(3);
  });
  it('builds on the last session, +1 when it felt easy', () => {
    expect(plannedValue({ last: 12, feltEasy: true, baseline: 15, stage: top, isTop: true })).toBe(13);
    expect(plannedValue({ last: 4, feltEasy: false, baseline: null, stage: mid, isTop: false })).toBe(4);
  });
  it('caps at the stage maximum except on the last stage', () => {
    expect(plannedValue({ last: 6, feltEasy: true, baseline: null, stage: mid, isTop: false })).toBe(6);
    expect(plannedValue({ last: null, feltEasy: false, baseline: 20, stage: mid, isTop: false })).toBe(6);
    expect(plannedValue({ last: 30, feltEasy: true, baseline: null, stage: top, isTop: true })).toBe(31);
  });
  it('never goes below the stage minimum', () => {
    expect(plannedValue({ last: 1, feltEasy: false, baseline: null, stage: mid, isTop: false })).toBe(3);
    expect(plannedValue({ last: null, feltEasy: false, baseline: 2, stage: mid, isTop: false })).toBe(3);
  });
});

describe('pickAccessories', () => {
  const o = (key: string, goal: string, muscle: string, lastDoneAt: number | null, sortOrder: number, sets = 3) =>
    ({ key, goal, muscle, sets, lastDoneAt, sortOrder });
  const opts = [
    o('chinup', 'pullups', 'lats', 300, 1), o('wide', 'pullups', 'lats', null, 2), o('leg_raise', 'pullups', 'abs', 100, 3),
    o('bar_dip', 'dips', 'triceps', null, 4), o('l_sit', 'dips', 'abs', 200, 5),
  ];
  it('takes turns between goals, least recently done first', () => {
    // dips' accessories were done longest ago (200 vs 300), so dips goes first.
    expect(pickAccessories(['pullups', 'dips'], opts, 3, new Map()).map((x) => x.key)).toEqual(['bar_dip', 'wide', 'l_sit']);
  });
  it('rotates the goal that gets the accessory when the budget is short', () => {
    const fresh = opts.map((x) => ({ ...x, lastDoneAt: null }));
    expect(pickAccessories(['pullups', 'dips'], fresh, 1, new Map())[0].goal).toBe('pullups');   // priority on ties
    const pullDone = fresh.map((x) => (x.key === 'chinup' ? { ...x, lastDoneAt: 500 } : x));
    expect(pickAccessories(['pullups', 'dips'], pullDone, 1, new Map())[0].goal).toBe('dips');
  });
  it('rotates: what was just done goes last', () => {
    expect(pickAccessories(['pullups'], opts, 3, new Map()).map((x) => x.key)).toEqual(['wide', 'leg_raise', 'chinup']);
  });
  it('keeps a primary muscle within 10 sets', () => {
    const picked = pickAccessories(['pullups'], opts, 3, new Map([['lats', 6]]));
    expect(picked.map((x) => x.key)).toEqual(['wide', 'leg_raise']);
  });
  it('fills the budget from the goals that still have options', () => {
    expect(pickAccessories(['dips', 'pullups'], opts.filter((x) => x.goal === 'pullups'), 2, new Map()).map((x) => x.key)).toEqual(['wide', 'leg_raise']);
    expect(pickAccessories(['pullups'], [], 2, new Map())).toEqual([]);
  });
});

describe('accessoryBudget / accessoryValue', () => {
  it('more accessories in longer sessions', () => {
    expect([30, 45, 60].map(accessoryBudget)).toEqual([1, 2, 3]);
    expect(accessoryBudget(null)).toBe(2);
  });
  it('first time: a share of today\'s main value, inside the range', () => {
    const range = { target_min: 2, target_max: 15 };
    expect(accessoryValue({ last: null, feltEasy: false, mainPlanned: 10, scale: 0.75, range })).toBe(8);
    expect(accessoryValue({ last: null, feltEasy: false, mainPlanned: 40, scale: 1, range })).toBe(15);
    expect(accessoryValue({ last: null, feltEasy: false, mainPlanned: null, scale: 1, range })).toBe(2);
  });
  it('then builds on its own last session, capped at the range', () => {
    const range = { target_min: 2, target_max: 15 };
    expect(accessoryValue({ last: 9, feltEasy: true, mainPlanned: 10, scale: 0.5, range })).toBe(10);
    expect(accessoryValue({ last: 15, feltEasy: true, mainPlanned: 10, scale: 0.5, range })).toBe(15);
  });
});
