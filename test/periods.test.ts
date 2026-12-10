import { describe, expect, it } from 'vitest';
import {
  addDays, canPause, maxPauseDays, pauseLength, pausedWeekOffsets, periodState, totalPauseDays,
} from '@/lib/training/periodRules';
import { sharedStreak } from '@/lib/social/streak';

// Thursday 10 Dec 2026, local noon.
const now = new Date(2026, 11, 10, 12);

describe('pauses', () => {
  it('allows 15% of the period', () => {
    expect(maxPauseDays(8)).toBe(8);
    expect(maxPauseDays(4)).toBe(4);
  });
  it('counts inclusive days', () => {
    expect(pauseLength({ startsOn: '2026-12-10', endsOn: '2026-12-12' })).toBe(3);
    expect(totalPauseDays([{ startsOn: '2026-12-01', endsOn: '2026-12-01' }, { startsOn: '2026-12-10', endsOn: '2026-12-11' }])).toBe(3);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('maps pause days to week offsets', () => {
    const weeks = pausedWeekOffsets([{ startsOn: '2026-11-30', endsOn: '2026-12-01' }], now);
    expect([...weeks]).toEqual([1]);
  });
  it('refuses overlaps, the past and going over the allowance', () => {
    const period = { startedOn: '2026-11-01', weeks: 4, daysPerWeek: 3 };
    const taken = [{ startsOn: '2026-12-10', endsOn: '2026-12-11' }];
    expect(canPause(period, taken, { startsOn: '2026-12-12', endsOn: '2026-12-13' }, '2026-12-10')).toBe(true);
    expect(canPause(period, taken, { startsOn: '2026-12-11', endsOn: '2026-12-12' }, '2026-12-10')).toBe(false);
    expect(canPause(period, taken, { startsOn: '2026-12-12', endsOn: '2026-12-14' }, '2026-12-10')).toBe(false);
    expect(canPause(period, [], { startsOn: '2026-12-09', endsOn: '2026-12-09' }, '2026-12-10')).toBe(false);
  });
});

describe('periodState', () => {
  // Started Sunday 15 Nov: this week is the 4th week of the period.
  const period = { startedOn: '2026-11-15', weeks: 4, daysPerWeek: 3 };

  it('counts saved weeks and the current week', () => {
    const s = periodState(period, [], [1, 3, 2, 3], now);
    expect(s.week).toBe(4);
    expect(s.saved).toBe(2);
    expect(s.finished).toBe(false);
    expect(s.endsOn).toBe('2026-12-12');
  });

  it('a paused week pushes the end back by a week', () => {
    const s = periodState(period, [{ startsOn: '2026-11-24', endsOn: '2026-11-25' }], [1, 3, 0, 3], now);
    expect(s.pausedWeeks).toBe(1);
    expect(s.week).toBe(3);
    expect(s.saved).toBe(2);
    expect(s.endsOn).toBe('2026-12-19');
    expect(s.pauseDaysLeft).toBe(2);
  });

  it('finishes once every training week has closed', () => {
    const s = periodState({ ...period, startedOn: '2026-11-01' }, [], [0, 3, 3, 3, 3, 3], now);
    expect(s.finished).toBe(true);
    expect(s.saved).toBe(4);
  });
});

describe('sharedStreak with a pause', () => {
  it('a frozen week neither counts nor breaks', () => {
    expect(sharedStreak([3, 0, 3], [3, 3, 3], 3, 3)).toBe(1);
    expect(sharedStreak([3, 0, 3], [3, 3, 3], 3, 3, new Set([1]))).toBe(2);
  });
});
