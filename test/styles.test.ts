import { describe, expect, it } from 'vitest';
import {
  BODY_GOAL_RULES, MIN_REST, adjustRest, balanceMixed, adjustSets, estimateMinutes, finisherAllowed, isVariant, nextLoad, pickExtras, planTabata,
  parseVariantCookie, roundToStep, rulesFor, styleFilter, tabataBlocks, tabataOpen,
} from '@/lib/training/styles';

describe('styles', () => {
  const opts = [
    { key: 'a', category: 'calisthenics' as const },
    { key: 'b', category: 'gym' as const },
  ];
  it('calisthenics keeps bodyweight only', () => {
    expect(styleFilter('calisthenics', opts).map((o) => o.key)).toEqual(['a']);
  });
  it('gym keeps weights when there are any, else falls back to bodyweight', () => {
    expect(styleFilter('gym', opts).map((o) => o.key)).toEqual(['b']);
    expect(styleFilter('gym', [opts[0]]).map((o) => o.key)).toEqual(['a']);
  });
  it('mixed keeps both', () => {
    expect(styleFilter('mixed', opts)).toHaveLength(2);
  });
  it('knows its variants', () => {
    expect(isVariant('tabata')).toBe(true);
    expect(isVariant('gym')).toBe(true);
    expect(isVariant('yoga')).toBe(false);
  });
});

describe('general goals', () => {
  it('weight loss shortens rests but never below the minimum', () => {
    const r = rulesFor('lose_weight');
    expect(adjustRest(90, r)).toBe(70);
    expect(adjustRest(30, r)).toBe(MIN_REST);
  });
  it('gain mass adds a set and lengthens rests', () => {
    const r = rulesFor('gain_mass');
    expect(adjustSets(3, r)).toBe(4);
    expect(adjustSets(5, r)).toBe(5);
    expect(adjustRest(60, r)).toBe(75);
  });
  it('no goal changes nothing', () => {
    const r = rulesFor(null);
    expect(adjustRest(90, r)).toBe(90);
    expect(adjustSets(3, r)).toBe(3);
    expect(r.extras).toBeNull();
  });
  it('abs adds 2-3 core exercises a workout from a weekly target', () => {
    const r = BODY_GOAL_RULES.abs;
    expect(r.extras?.pool).toBe('core');
    expect(r.extras?.count(60, 2, false)).toBe(3); // 15 sets over 2 days
    expect(r.extras?.count(60, 3, false)).toBe(2);
    expect(r.extras?.count(60, 5, false)).toBe(2); // never under 2
    expect(r.extras?.count(30, 2, false)).toBe(2); // short session
    expect(r.extras?.count(60, 3, true)).toBe(3); // hard: 20 sets
  });
  it('HIIT blocks stop at 3 a week (4 on hard)', () => {
    expect(finisherAllowed(2)).toBe(true);
    expect(finisherAllowed(3)).toBe(false);
    expect(finisherAllowed(3, true)).toBe(true);
  });
  it('hard adds a set to accessories', () => {
    expect(adjustSets(3, rulesFor('general', 'hard'))).toBe(4);
    expect(adjustSets(3, rulesFor('general'))).toBe(3);
  });
  it('extras rotate: least recently done first, skipping what is in the workout', () => {
    const pool = [{ exercise_id: 'plank', sort_order: 0 }, { exercise_id: 'dead_bug', sort_order: 1 }, { exercise_id: 'hollow', sort_order: 2 }];
    const last = new Map([['plank', 100], ['dead_bug', 50]]);
    expect(pickExtras(pool, 2, new Set(), last).map((p) => p.exercise_id)).toEqual(['hollow', 'dead_bug']);
    expect(pickExtras(pool, 2, new Set(['hollow']), last).map((p) => p.exercise_id)).toEqual(['dead_bug', 'plank']);
  });
});

describe('weighted exercises (double progression)', () => {
  const range = { target_min: 8, target_max: 12 };
  it('starts at the start weight and the bottom of the range', () => {
    expect(nextLoad({ last: null, feltEasy: false, feltHard: false, range, start: 8, step: 1 })).toEqual({ weight: 8, reps: 8 });
  });
  it('adds weight once every set reached the top', () => {
    expect(nextLoad({ last: { weight: 10, reps: [12, 12, 12] }, feltEasy: false, feltHard: false, range, start: 8, step: 1 })).toEqual({ weight: 11, reps: 8 });
  });
  it('does not add weight when it felt hard', () => {
    expect(nextLoad({ last: { weight: 10, reps: [12, 12, 12] }, feltEasy: false, feltHard: true, range, start: 8, step: 1 })).toEqual({ weight: 10, reps: 12 });
  });
  it('drops weight when sets fell under the range and it felt hard', () => {
    expect(nextLoad({ last: { weight: 20, reps: [7, 6, 5] }, feltEasy: false, feltHard: true, range, start: 8, step: 2.5 })).toEqual({ weight: 17.5, reps: 8 });
  });
  it('otherwise keeps the weight and aims a rep higher (two when easy)', () => {
    expect(nextLoad({ last: { weight: 10, reps: [9, 9, 8] }, feltEasy: false, feltHard: false, range, start: 8, step: 1 })).toEqual({ weight: 10, reps: 10 });
    expect(nextLoad({ last: { weight: 10, reps: [9, 9, 8] }, feltEasy: true, feltHard: false, range, start: 8, step: 1 })).toEqual({ weight: 10, reps: 11 });
  });
  it('rounds to the step', () => {
    expect(roundToStep(21.3, 2.5)).toBe(22.5);
    expect(roundToStep(7.6, 1)).toBe(8);
  });
});

describe('Tabata', () => {
  const pool = [
    { exercise_id: 'burpee', sort_order: 0, muscle: 'quads' },
    { exercise_id: 'jump_squat', sort_order: 1, muscle: 'quads' },
    { exercise_id: 'mountain_climber', sort_order: 2, muscle: 'abs' },
    { exercise_id: 'pushup', sort_order: 3, muscle: 'chest' },
    { exercise_id: 'skater', sort_order: 4, muscle: 'glutes' },
    { exercise_id: 'crunch', sort_order: 5, muscle: 'obliques' },
  ];
  it('alternates legs and the rest of the body, all different', () => {
    const p = planTabata(pool, 4, 1, new Map());
    expect(p.map((x) => x.exercise_id)).toEqual(['burpee', 'mountain_climber', 'jump_squat', 'pushup']);
  });
  it('gives legs at least the asked number of blocks', () => {
    const p = planTabata(pool, 3, 3, new Map());
    expect(p.filter((x) => ['quads', 'glutes'].includes(x.muscle))).toHaveLength(3);
  });
  it('rotates by last done', () => {
    const p = planTabata(pool, 2, 1, new Map([['burpee', 10], ['mountain_climber', 10]]));
    expect(p.map((x) => x.exercise_id)).toEqual(['jump_squat', 'pushup']);
  });
  it('never repeats when the pool is small', () => {
    expect(planTabata(pool.slice(0, 2), 4, 1, new Map())).toHaveLength(2);
  });
  it('blocks by session length and once a week', () => {
    expect([tabataBlocks(30), tabataBlocks(45), tabataBlocks(60)]).toEqual([3, 4, 5]);
    expect(tabataOpen(0)).toBe(true);
    expect(tabataOpen(1)).toBe(false);
  });
});

describe('preview duration and the day cookie', () => {
  it('estimates minutes', () => {
    expect(estimateMinutes([{ sets: 3, planned: 10, rest: 60, measure: 'reps' }])).toBe(5);
    expect(estimateMinutes([{ sets: 8, planned: 20, rest: 10, measure: 'seconds', tabata: true }])).toBe(4);
  });
  it('keeps today’s pick for today only', () => {
    expect(parseVariantCookie('gym|2026-12-12', '2026-12-12')).toBe('gym');
    expect(parseVariantCookie('gym|2026-12-11', '2026-12-12')).toBeNull();
    expect(parseVariantCookie('yoga|2026-12-12', '2026-12-12')).toBeNull();
  });
});

describe('mixed style', () => {
  const cat = (o: { key: string }) => (o.key.startsWith('db') ? 'gym' : 'calisthenics');
  it('swaps the last pick for the other kind when one kind is missing', () => {
    const chosen = [{ key: 'chinup', goal: 'pullups' }, { key: 'wall_sit', goal: 'squats' }];
    const options = [...chosen, { key: 'db_row', goal: 'pullups' }, { key: 'db_goblet', goal: 'squats' }];
    expect(balanceMixed(chosen, options, cat).map((o) => o.key)).toEqual(['chinup', 'db_goblet']);
  });
  it('leaves a single pick or an already mixed list alone', () => {
    const one = [{ key: 'chinup', goal: 'pullups' }];
    expect(balanceMixed(one, [...one, { key: 'db_row', goal: 'pullups' }], cat)).toEqual(one);
    const both = [{ key: 'chinup', goal: 'pullups' }, { key: 'db_row', goal: 'pullups' }];
    expect(balanceMixed(both, both, cat)).toEqual(both);
  });
});
