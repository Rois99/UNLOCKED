import { describe, expect, it } from 'vitest';
import { weekTiles } from '@/lib/training/week';
import { muscleLevels, summarize } from '@/lib/training/muscles';
import { sharedStreak, workoutsPerWeek } from '@/lib/social/streak';
import { DEFAULT_LOOK, parseLook } from '@/lib/avatar';
import type { HistoryWorkout } from '@/lib/training/history';

describe('weekTiles', () => {
  it('marks done, today, missed and upcoming days', () => {
    const tiles = weekTiles([0, 2, 4, 6], [0], 4);
    expect(tiles.map((t) => t.state)).toEqual(['done', 'missed', 'today', 'upcoming']);
  });

  it('lets a workout on an unplanned day fill the earliest missed tile', () => {
    const tiles = weekTiles([0, 2, 4], [1], 4);
    expect(tiles.map((t) => t.state)).toEqual(['done', 'missed', 'today']);
  });
});

describe('muscleLevels', () => {
  const at = new Date('2026-12-10T20:00:00Z');
  const sets = Array.from({ length: 9 }, () => ({ loggedAt: '2026-12-10T19:00:00Z', primary: 'lats', secondary: ['biceps'] }));

  it('heats the primary muscle most and the secondary less', () => {
    const levels = muscleLevels(sets, at);
    expect(levels.lats).toBe(4);
    expect(levels.biceps).toBeGreaterThan(0);
    expect(levels.biceps).toBeLessThan(levels.lats);
    expect(levels.quads).toBe(0);
  });

  it('cools down over the following days and ignores sets after the moment', () => {
    expect(muscleLevels(sets, new Date('2026-12-16T20:00:00Z')).lats).toBeLessThan(2);
    expect(muscleLevels(sets, new Date('2026-12-09T20:00:00Z')).lats).toBe(0);
  });

  it('summarizes the hardest worked and idle groups', () => {
    const { worked, idle } = summarize(muscleLevels(sets, at));
    expect(worked).toEqual(['lats']);
    expect(idle).toContain('quads');
  });
});

describe('training partner streak', () => {
  it('counts weeks where both met their plan, not breaking on an open week', () => {
    expect(sharedStreak([1, 3, 3, 2], [0, 3, 3, 3], 3, 3)).toBe(2);
    expect(sharedStreak([3, 3], [3, 3], 3, 3)).toBe(2);
    expect(sharedStreak([3, 3], [3, 3], 0, 3)).toBe(0);
  });

  it('buckets finished workouts by week, this week first', () => {
    const now = new Date(2026, 11, 10, 12);   // Thursday
    const w = (d: Date): HistoryWorkout => ({ id: d.toISOString(), scheduledDate: '', startedAt: null, finishedAt: d.toISOString(), exercises: [] });
    const counts = workoutsPerWeek([w(new Date(2026, 11, 8)), w(new Date(2026, 11, 2)), w(new Date(2026, 10, 30))], 3, now);
    expect(counts).toEqual([1, 2, 0]);
  });
});

describe('parseLook', () => {
  it('keeps allowed values and replaces anything else with the default', () => {
    expect(parseLook({ build: 'broad', skin: '#4E2F1E', hairStyle: 'bald', hairColor: '#8A8A8A', beard: false }))
      .toEqual({ build: 'broad', skin: '#4E2F1E', hairStyle: 'bald', hairColor: '#8A8A8A', beard: false });
    expect(parseLook({ build: 'huge', skin: 'red', beard: 'yes' })).toEqual(DEFAULT_LOOK);
    expect(parseLook(null)).toEqual(DEFAULT_LOOK);
  });
});
