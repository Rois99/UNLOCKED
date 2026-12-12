import { describe, expect, it } from 'vitest';
import { nextOfPair, pairExercises, pairScore, parseSpots, questionsFor, spotQuestion, supersetMinutes } from '@/lib/training/supersets';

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

describe('supersets stay in one area of the place', () => {
  const dipsBars = { id: 'dips', muscle: 'triceps', equipment: ['parallel_bars'] };
  const pullBar = { id: 'pull', muscle: 'upper_back', equipment: ['pull_up_bar'] };
  const row = { id: 'row', muscle: 'lats', equipment: ['dumbbells', 'bench'] };
  const press = { id: 'press', muscle: 'chest', equipment: ['dumbbells', 'bench'] };
  const pushup = { id: 'pushup', muscle: 'chest', equipment: [] };
  const plank = { id: 'plank', muscle: 'core', equipment: [] };
  it('before any answer: bar with dip bars, weights apart, floor work anywhere', () => {
    expect(pairScore(dipsBars, pullBar)).toBe(3);
    expect(pairScore(dipsBars, row)).toBe(0);
    expect(pairScore(row, pushup)).toBe(3);
    expect(pairScore(dipsBars, plank)).toBe(1);
  });
  it("Roi's parents' place: bar near dip bars, weights far; push-ups pair with the weights", () => {
    const spots = { bar_dips: true, bar_weights: false, dips_weights: false };
    expect(pairScore(pullBar, dipsBars, spots)).toBe(3);
    expect(pairScore(pullBar, press, spots)).toBe(0);
    expect(pairScore(row, pushup, spots)).toBe(3);
  });
  it('bar far from the dip bars splits them', () => {
    expect(pairScore(pullBar, dipsBars, { bar_dips: false })).toBe(0);
  });
  it('near links chain: bar near weights and weights near dips puts all in one area', () => {
    expect(pairScore(pullBar, press, { bar_dips: false, bar_weights: true, dips_weights: true })).toBe(3);
    expect(pairScore(pullBar, dipsBars, { bar_dips: false, bar_weights: true, dips_weights: true })).toBe(3);
  });
  it('asks one question at a time, only when the answer changes the pairs', () => {
    expect(spotQuestion([pullBar, dipsBars])).toBe('bar_dips');
    expect(spotQuestion([pullBar, dipsBars], { bar_dips: true })).toBeNull();
    expect(spotQuestion([pullBar, press])).toBe('bar_weights');
    expect(spotQuestion([pushup, plank])).toBeNull();
  });
  it('lists only the questions the place has equipment for, and reads the older answer', () => {
    expect(questionsFor(['pull_up_bar', 'parallel_bars'])).toEqual(['bar_dips']);
    expect(questionsFor(['pull_up_bar', 'dumbbells'])).toEqual(['bar_weights']);
    expect(parseSpots({ bar_dips: false, junk: 1 }, true)).toEqual({ bar_weights: true, dips_weights: true, bar_dips: false });
  });
});
