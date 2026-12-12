import { describe, expect, it } from 'vitest';
import { nextOfPair, pairExercises, pairScore, stationQuestion, supersetMinutes } from '@/lib/training/supersets';

const dips = { id: 'dips', muscle: 'triceps', secondary: ['chest', 'front_shoulder'] };
const pullups = { id: 'pull', muscle: 'upper_back', secondary: ['lats', 'biceps'] };
const pushups = { id: 'push', muscle: 'chest', secondary: ['triceps'] };
const squat = { id: 'squat', muscle: 'quads', secondary: ['glutes'] };
const press = { id: 'press', muscle: 'front_shoulder', secondary: ['triceps'] };
const plank = { id: 'plank', muscle: 'abs' };

describe('supersets', () => {
  it('pairs opposing muscles first and never the same ones', () => {
    expect(pairScore(dips, pullups)).toBe(3);
    expect(pairScore(pushups, squat)).toBe(2);
    expect(pairScore(squat, plank)).toBe(1);
    expect(pairScore(dips, pushups)).toBe(0);
    expect(pairScore(dips, press)).toBe(0);
    expect(pairScore({ ...plank, tabata: true }, squat)).toBe(0);
  });

  it('pairs a workout in order, best partner first', () => {
    const p = pairExercises([dips, pushups, pullups, squat]);
    expect(p.get('dips')).toBe('pull');
    expect(p.get('pull')).toBe('dips');
    expect(p.get('push')).toBe('squat');
  });

  it('leaves an exercise alone when nothing fits', () => {
    const p = pairExercises([dips, pushups, press]);
    expect(p.size).toBe(0);
  });

  it('takes turns inside a pair, the one behind first', () => {
    expect(nextOfPair({ id: 'a', done: 1, left: 4 }, { id: 'b', done: 0, left: 3 })).toBe('b');
    expect(nextOfPair({ id: 'a', done: 1, left: 4 }, { id: 'b', done: 1, left: 2 })).toBe('a');
    expect(nextOfPair({ id: 'a', done: 3, left: 2 }, { id: 'b', done: 3, left: 0 })).toBe('a');
  });

  it('saves time', () => {
    const rows = [
      { id: 'dips', sets: 5, work: 60, rest: 150 },
      { id: 'pull', sets: 3, work: 30, rest: 150 },
    ];
    const plain = supersetMinutes(rows, new Map());
    const ss = supersetMinutes(rows, pairExercises([dips, pullups]));
    expect(ss).toBeLessThan(plain);
  });
});

describe('supersets stay at one station', () => {
  const dipsBars = { id: 'dips', muscle: 'triceps', equipment: ['parallel_bars'] };
  const pullBar = { id: 'pull', muscle: 'upper_back', equipment: ['pull_up_bar'] };
  const row = { id: 'row', muscle: 'lats', equipment: ['dumbbells', 'bench'] };
  const curl = { id: 'curl', muscle: 'biceps', equipment: ['dumbbells'] };
  const plank = { id: 'plank', muscle: 'core', equipment: [] };
  it('pairs the bar with the dip bars, and floor work with anything', () => {
    expect(pairScore(dipsBars, pullBar)).toBe(3);
    expect(pairScore(dipsBars, plank)).toBe(1);
    expect(pairScore(row, plank)).toBe(1);
  });
  it('does not pair the bars with weights unless the user said they are close', () => {
    expect(pairScore(dipsBars, row)).toBe(0);
    expect(pairScore(dipsBars, curl)).toBe(0);
    expect(pairScore(dipsBars, row, true)).toBe(3);
  });
  it('asks only when being close would add a pair', () => {
    expect(stationQuestion([dipsBars, row])).toBe(true);
    expect(stationQuestion([dipsBars, pullBar])).toBe(false);
  });
});
