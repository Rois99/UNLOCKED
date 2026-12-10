/**
 * Tests for the database-facing parts of lib/training/plan.ts. The pure
 * planning rules (frequency, planned values, nextStage…) live in
 * lib/training/rules.ts and are covered by test/rules.test.ts.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BodyArea, Exercise, Feedback, GoalAccessory, ProgressionStage, UserGoal } from '@/types';
import { createFakeSupabase, hasFilter, type Query } from './fakeSupabase';

const db = vi.hoisted(() => ({ fake: null as unknown as ReturnType<typeof createFakeSupabase> }));
vi.mock('@/lib/supabase-admin', async () => {
  const { createFakeSupabase } = await import('./fakeSupabase');
  db.fake = createFakeSupabase();
  return { supabaseAdmin: db.fake.client };
});
// loadContent is wrapped in React's per-request cache; run it fresh in every test.
vi.mock('react', async (orig) => ({ ...(await orig<typeof import('react')>()), cache: <T>(fn: T) => fn }));

const {
  fits, pickStage, openAccessories, loadFitContext, lastPerformances, lastPerformance,
  insertExercise, applyProgression, closeStaleWorkouts,
} = await import('@/lib/training/plan');

// ── Fixtures ────────────────────────────────────────────────────────────────

const USER = 'user-1';

function exercise(id: string, over: Partial<Exercise> = {}): Exercise {
  return {
    id, name: id, goal_id: null, measure_type: 'reps' as Exercise['measure_type'], primary_muscle: 'back',
    secondary_muscles: [], body_areas: [], equipment: [], difficulty: null, standard: null, tips: null, video_url: null,
    ...over,
  } as Exercise;
}

function stage(goal_id: string, n: number, exercise_id: string, over: Partial<ProgressionStage> = {}): ProgressionStage {
  return {
    goal_id, stage: n, exercise_id, sets: 3, target_min: 5, target_max: 10, rest_seconds: 90,
    advance_rule: null, regress_rule: null, notes: null, ...over,
  } as ProgressionStage;
}

function userGoal(goal_id: string, current_stage: number, over: Partial<UserGoal> = {}): UserGoal {
  return {
    id: `ug-${goal_id}`, user_id: USER, goal_id, priority: 1, kind: 'trophy', skill_id: null, exercise_id: null,
    target_value: null, current_stage, created_at: '2026-01-01T00:00:00Z', archived_at: null, ...over,
  } as UserGoal;
}

function accessory(goal_id: string, exercise_id: string, over: Partial<GoalAccessory> = {}): GoalAccessory {
  return {
    goal_id, exercise_id, min_stage: 1, max_stage: null, min_main: null, max_main: null,
    sets: 2, target_min: 5, target_max: 10, rest_seconds: 60, scale: null, ...over,
  } as GoalAccessory;
}

type HistoryRow = {
  exercise_id: string;
  workout_id: string;
  finished_at: string | null;
  values: (number | null)[];
  feedback?: Feedback | null;
  workoutFeedback?: Feedback | null;
};

const historyRow = (h: HistoryRow) => ({
  exercise_id: h.exercise_id,
  workout_id: h.workout_id,
  feedback: h.feedback ?? null,
  workouts: { user_id: USER, status: 'completed', finished_at: h.finished_at, feedback: h.workoutFeedback ?? null },
  // Reversed on purpose: proves sets are ordered by set_number.
  workout_sets: h.values.map((v, i) => ({ set_number: i + 1, actual_value: v })).reverse(),
});

type ScoredRow = {
  exercise_id: string;
  goal_id: string | null;
  values?: (number | null)[];
  status?: 'done' | 'swapped';
  swap_reason?: string | null;
  role?: 'main' | 'accessory';
};

type World = {
  goals?: UserGoal[];
  stages?: ProgressionStage[];
  exercises?: Exercise[];
  location?: { id: string; equipment: string[] } | null;
  frozen?: BodyArea[];
  history?: HistoryRow[];
  scored?: ScoredRow[];
};

const isHistoryQuery = (q: Query) => q.table === 'workout_exercises' && q.op === 'select' && !!q.columns?.startsWith('exercise_id');

function setWorld(w: World) {
  let weCounter = 0;
  db.fake.respond((q) => {
    if (q.op === 'select') {
      switch (q.table) {
        case 'user_goals':         return { data: w.goals ?? [] };
        case 'progression_stages': return { data: w.stages ?? [] };
        case 'exercises':          return { data: w.exercises ?? [] };
        case 'goal_accessories':   return { data: [] };
        case 'training_locations': return { data: w.location ?? null };
        case 'frozen_areas':       return { data: (w.frozen ?? []).map((area) => ({ area })) };
        case 'workout_exercises':
          if (isHistoryQuery(q)) return { data: (w.history ?? []).map(historyRow) };
          return {
            data: (w.scored ?? []).map((s) => ({
              exercise_id: s.exercise_id, goal_id: s.goal_id, status: s.status ?? 'done',
              swap_reason: s.swap_reason ?? null, role: s.role ?? 'main',
              workout_sets: (s.values ?? []).map((v) => ({ actual_value: v })),
            })),
          };
      }
    }
    if (q.op === 'insert' && q.table === 'workout_exercises') return { data: { id: `we-${++weCounter}` } };
    return undefined;
  });
}

beforeEach(() => db.fake.reset());

// ── fits ────────────────────────────────────────────────────────────────────

describe('fits', () => {
  it('accepts any equipment when the location is unknown (null)', () => {
    expect(fits({ equipment: ['bar', 'rings'], body_areas: [] }, { equipment: null, frozen: [] })).toBe(true);
  });

  it('accepts exercises that need no equipment anywhere', () => {
    expect(fits({ equipment: [], body_areas: [] }, { equipment: [], frozen: [] })).toBe(true);
  });

  it('requires every piece of equipment to be available', () => {
    const ctx = { equipment: ['bar'], frozen: [] };
    expect(fits({ equipment: ['bar'], body_areas: [] }, ctx)).toBe(true);
    expect(fits({ equipment: ['bar', 'rings'], body_areas: [] }, ctx)).toBe(false);
  });

  it('rejects exercises that load a frozen body area', () => {
    const ctx = { equipment: null, frozen: ['wrist'] as BodyArea[] };
    expect(fits({ equipment: [], body_areas: ['shoulder', 'wrist'] }, ctx)).toBe(false);
    expect(fits({ equipment: [], body_areas: ['shoulder'] }, ctx)).toBe(true);
  });
});

// ── pickStage ───────────────────────────────────────────────────────────────

describe('pickStage', () => {
  const exById = new Map([
    ['ex1', exercise('ex1')],
    ['ex2', exercise('ex2', { equipment: ['bar'] })],
    ['ex3', exercise('ex3', { body_areas: ['wrist'] })],
    ['other', exercise('other')],
  ]);
  const stages = [
    stage('pull', 1, 'ex1'), stage('pull', 2, 'ex2'), stage('pull', 3, 'ex3'), stage('pull', 4, 'ex1'),
    stage('push', 3, 'other'),
  ];
  const open = { equipment: null, frozen: [] };

  it('returns the current stage when it fits', () => {
    expect(pickStage(userGoal('pull', 3), stages, exById, open))
      .toMatchObject({ stage: { stage: 3 }, exercise: { id: 'ex3' }, lowered: false });
  });

  it('never picks a harder stage than the current one', () => {
    expect(pickStage(userGoal('pull', 2), stages, exById, open)?.stage.stage).toBe(2);
  });

  it('falls back to the nearest easier stage that fits and marks it lowered', () => {
    expect(pickStage(userGoal('pull', 3), stages, exById, { equipment: null, frozen: ['wrist'] }))
      .toMatchObject({ stage: { stage: 2 }, exercise: { id: 'ex2' }, lowered: true });
    expect(pickStage(userGoal('pull', 3), stages, exById, { equipment: [], frozen: ['wrist'] }))
      .toMatchObject({ stage: { stage: 1 }, exercise: { id: 'ex1' }, lowered: true });
  });

  it('skips stages whose exercise is missing from the content', () => {
    expect(pickStage(userGoal('pull', 2), [stage('pull', 1, 'ex1'), stage('pull', 2, 'ghost')], exById, open))
      .toMatchObject({ stage: { stage: 1 }, lowered: true });
  });

  it('only looks at the goal\'s own track', () => {
    expect(pickStage(userGoal('push', 3), stages, exById, open)?.exercise.id).toBe('other');
    expect(pickStage(userGoal('legs', 3), stages, exById, open)).toBeNull();
  });

  it('returns null when nothing on the track fits', () => {
    const blocked = new Map([['ex1', exercise('ex1', { equipment: ['rings'] })]]);
    expect(pickStage(userGoal('pull', 1), [stage('pull', 1, 'ex1')], blocked, { equipment: [], frozen: [] })).toBeNull();
  });
});

// ── openAccessories ─────────────────────────────────────────────────────────

describe('openAccessories', () => {
  const exById = new Map([
    ['rows', exercise('rows')],
    ['rings', exercise('rings', { equipment: ['rings'] })],
    ['hang', exercise('hang', { body_areas: ['shoulder'] })],
  ]);
  const ctx = { equipment: [], frozen: ['shoulder'] as BodyArea[] };
  const ids = (list: GoalAccessory[]) => list.map((a) => a.exercise_id);

  it('keeps only this goal\'s accessories that fit the place and body', () => {
    const list = [accessory('pull', 'rows'), accessory('pull', 'rings'), accessory('pull', 'hang'), accessory('push', 'rows'), accessory('pull', 'ghost')];
    expect(ids(openAccessories('pull', 1, undefined, list, exById, ctx))).toEqual(['rows']);
  });

  it('respects the stage window', () => {
    const list = [accessory('pull', 'rows', { min_stage: 2, max_stage: 3 })];
    expect(ids(openAccessories('pull', 1, undefined, list, exById, ctx))).toEqual([]);
    expect(ids(openAccessories('pull', 2, undefined, list, exById, ctx))).toEqual(['rows']);
    expect(ids(openAccessories('pull', 3, undefined, list, exById, ctx))).toEqual(['rows']);
    expect(ids(openAccessories('pull', 4, undefined, list, exById, ctx))).toEqual([]);
  });

  it('gates on today\'s main value: at least min_main, below max_main', () => {
    const list = [accessory('pull', 'rows', { min_main: 3, max_main: 8 })];
    expect(ids(openAccessories('pull', 1, 2, list, exById, ctx))).toEqual([]);
    expect(ids(openAccessories('pull', 1, 3, list, exById, ctx))).toEqual(['rows']);
    expect(ids(openAccessories('pull', 1, 7, list, exById, ctx))).toEqual(['rows']);
    expect(ids(openAccessories('pull', 1, 8, list, exById, ctx))).toEqual([]);
  });

  it('treats an unknown main value as 0 for min_main and ignores max_main', () => {
    expect(ids(openAccessories('pull', 1, null, [accessory('pull', 'rows', { min_main: 1 })], exById, ctx))).toEqual([]);
    expect(ids(openAccessories('pull', 1, null, [accessory('pull', 'rows', { max_main: 1 })], exById, ctx))).toEqual(['rows']);
  });

  it('skips the main-value gates when the main value is undefined', () => {
    const list = [accessory('pull', 'rows', { min_main: 50, max_main: 1 })];
    expect(ids(openAccessories('pull', 1, undefined, list, exById, ctx))).toEqual(['rows']);
  });
});

// ── loadFitContext ──────────────────────────────────────────────────────────

describe('loadFitContext', () => {
  it('uses the default location and active frozen areas', async () => {
    setWorld({ location: { id: 'loc1', equipment: ['bar'] }, frozen: ['knee'] });
    expect(await loadFitContext(USER)).toEqual({ locationId: 'loc1', ctx: { equipment: ['bar'], frozen: ['knee'] } });
    expect(hasFilter(db.fake.queries('training_locations')[0], 'eq', 'is_default', true)).toBe(true);
    expect(hasFilter(db.fake.queries('frozen_areas')[0], 'is', 'released_at', null)).toBe(true);
  });

  it('uses the given location when one is passed', async () => {
    setWorld({ location: { id: 'loc2', equipment: [] } });
    await loadFitContext(USER, 'loc2');
    const [loc] = db.fake.queries('training_locations');
    expect(hasFilter(loc, 'eq', 'id', 'loc2')).toBe(true);
    expect(hasFilter(loc, 'eq', 'is_default')).toBe(false);
  });

  it('treats a missing location as "any equipment"', async () => {
    setWorld({ location: null });
    expect(await loadFitContext(USER)).toEqual({ locationId: null, ctx: { equipment: null, frozen: [] } });
  });
});

// ── lastPerformances ────────────────────────────────────────────────────────

describe('lastPerformances', () => {
  const at = (day: number) => `2026-11-${String(day).padStart(2, '0')}T10:00:00Z`;

  it('does not query when there are no exercises', async () => {
    expect((await lastPerformances(USER, [])).size).toBe(0);
    expect(db.fake.log).toHaveLength(0);
  });

  it('queries each exercise once, for this user\'s finished workouts', async () => {
    setWorld({});
    await lastPerformances(USER, ['a', 'b', 'a']);
    const [q] = db.fake.log;
    expect(hasFilter(q, 'in', 'exercise_id', ['a', 'b'])).toBe(true);
    expect(hasFilter(q, 'eq', 'workouts.user_id', USER)).toBe(true);
    expect(hasFilter(q, 'in', 'workouts.status', ['completed', 'partial'])).toBe(true);
  });

  it('keeps the newest performance per exercise, with sets in order and nulls dropped', async () => {
    setWorld({
      history: [
        { exercise_id: 'a', workout_id: 'w1', finished_at: at(1), values: [1, 1, 1] },
        { exercise_id: 'a', workout_id: 'w3', finished_at: at(20), values: [8, null, 6], feedback: 'easy' },
        { exercise_id: 'a', workout_id: 'w2', finished_at: at(10), values: [5, 5, 5] },
        { exercise_id: 'b', workout_id: 'w2', finished_at: at(10), values: [3], workoutFeedback: 'ok' },
      ],
    });
    const r = await lastPerformances(USER, ['a', 'b']);
    expect(r.get('a')).toEqual({ values: [8, 6], feedback: 'easy', workoutFeedback: null, finishedAt: at(20), hardInARow: 0 });
    expect(r.get('b')).toEqual({ values: [3], feedback: null, workoutFeedback: 'ok', finishedAt: at(10), hardInARow: 0 });
  });

  it('skips the excluded workout, unfinished workouts and sessions with no values', async () => {
    setWorld({
      history: [
        { exercise_id: 'a', workout_id: 'current', finished_at: at(30), values: [9] },
        { exercise_id: 'a', workout_id: 'open', finished_at: null, values: [9] },
        { exercise_id: 'a', workout_id: 'empty', finished_at: at(20), values: [null, null] },
        { exercise_id: 'a', workout_id: 'old', finished_at: at(1), values: [4, 4] },
      ],
    });
    expect((await lastPerformances(USER, ['a'], 'current')).get('a')?.values).toEqual([4, 4]);
  });

  it('counts up to two hard sessions in a row, by exercise or workout feedback', async () => {
    setWorld({
      history: [
        { exercise_id: 'a', workout_id: 'w2', finished_at: at(20), values: [5], feedback: 'hard' },
        { exercise_id: 'a', workout_id: 'w1', finished_at: at(10), values: [5], workoutFeedback: 'hard' },
        { exercise_id: 'b', workout_id: 'w2', finished_at: at(20), values: [5], feedback: 'hard' },
        { exercise_id: 'b', workout_id: 'w1', finished_at: at(10), values: [5], feedback: 'ok' },
        { exercise_id: 'c', workout_id: 'w2', finished_at: at(20), values: [5], feedback: 'ok' },
        { exercise_id: 'c', workout_id: 'w1', finished_at: at(10), values: [5], feedback: 'hard' },
      ],
    });
    const r = await lastPerformances(USER, ['a', 'b', 'c']);
    expect(r.get('a')?.hardInARow).toBe(2);
    expect(r.get('b')?.hardInARow).toBe(1);
    expect(r.get('c')?.hardInARow).toBe(0);   // the most recent one was fine
  });

  it('only looks at the two most recent sessions for the hard streak', async () => {
    setWorld({
      history: [
        { exercise_id: 'a', workout_id: 'w3', finished_at: at(20), values: [5], feedback: 'hard' },
        { exercise_id: 'a', workout_id: 'w2', finished_at: at(15), values: [null] },        // no values: not a session
        { exercise_id: 'a', workout_id: 'w1', finished_at: at(10), values: [5], feedback: 'hard' },
        { exercise_id: 'b', workout_id: 'w3', finished_at: at(20), values: [5], feedback: 'hard' },
        { exercise_id: 'b', workout_id: 'w2', finished_at: at(15), values: [5], feedback: 'ok' },
        { exercise_id: 'b', workout_id: 'w1', finished_at: at(10), values: [5], feedback: 'hard' },
      ],
    });
    const r = await lastPerformances(USER, ['a', 'b']);
    expect(r.get('a')?.hardInARow).toBe(2);
    expect(r.get('b')?.hardInARow).toBe(1);
  });

  it('lastPerformance returns null when there is no history', async () => {
    setWorld({});
    expect(await lastPerformance(USER, 'a')).toBeNull();
  });
});

// ── insertExercise ──────────────────────────────────────────────────────────

describe('insertExercise', () => {
  const stageLimits = { sets: 2, target_min: 1, target_max: 5, rest_seconds: 60 };

  it('saves the stage limits and one empty set row per planned set', async () => {
    setWorld({});
    const id = await insertExercise('w1', 30, 'ex', 'pull', stageLimits, 4, 'we-old');
    expect(id).toBe('we-1');
    const row = db.fake.queries('workout_exercises', 'insert')[0].payload as Record<string, unknown>;
    expect(row).toMatchObject({
      workout_id: 'w1', position: 30, exercise_id: 'ex', goal_id: 'pull', planned_sets: 2,
      target_min: 1, target_max: 5, rest_seconds: 60, replaces_id: 'we-old',
    });
    expect(row).not.toHaveProperty('role');   // main rows don't name their role
    expect(db.fake.queries('workout_sets', 'insert')[0].payload).toEqual([
      { workout_exercise_id: 'we-1', set_number: 1, planned_value: 4 },
      { workout_exercise_id: 'we-1', set_number: 2, planned_value: 4 },
    ]);
  });

  it('marks accessory rows', async () => {
    setWorld({});
    await insertExercise('w1', 10, 'ex', 'pull', stageLimits, 4, undefined, 'accessory');
    expect(db.fake.queries('workout_exercises', 'insert')[0].payload).toMatchObject({ role: 'accessory', replaces_id: null });
  });

  it('throws without inserting sets when the exercise insert fails', async () => {
    db.fake.respond((q) => (q.op === 'insert' ? { error: { message: 'nope' } } : undefined));
    await expect(insertExercise('w1', 10, 'ex', null, stageLimits, 1)).rejects.toThrow('nope');
    expect(db.fake.queries('workout_sets')).toHaveLength(0);
  });
});

// ── applyProgression ────────────────────────────────────────────────────────

describe('applyProgression', () => {
  const stages = [stage('pull', 1, 'neg'), stage('pull', 2, 'pullup'), stage('pull', 3, 'archer')];
  const prev = (values: number[], exercise_id = 'pullup') => [{ exercise_id, workout_id: 'w-prev', finished_at: '2026-12-01T00:00:00Z', values }];
  const updates = () => db.fake.queries('user_goals', 'update').map((q) => q.payload);

  async function run(w: Partial<World>) {
    setWorld({ goals: [userGoal('pull', 2)], stages, ...w });
    await applyProgression(USER, 'w-now');
  }

  it('moves up a stage after two sessions at the stage maximum', async () => {
    await run({ scored: [{ exercise_id: 'pullup', goal_id: 'pull', values: [10, 10, 12] }], history: prev([10, 10, 10]) });
    expect(updates()).toEqual([{ current_stage: 3 }]);
    expect(hasFilter(db.fake.queries('user_goals', 'update')[0], 'eq', 'id', 'ug-pull')).toBe(true);
  });

  it('clears the opening-check number when the stage changes', async () => {
    await run({
      goals: [userGoal('pull', 2, { baseline_value: 6 })],
      scored: [{ exercise_id: 'pullup', goal_id: 'pull', values: [10, 10, 10] }], history: prev([10, 10, 10]),
    });
    expect(updates()).toEqual([{ current_stage: 3, baseline_value: null }]);
  });

  it('moves down a stage after two sessions below the minimum, counting empty sets as 0', async () => {
    await run({ scored: [{ exercise_id: 'pullup', goal_id: 'pull', values: [6, null] }], history: prev([4]) });
    expect(updates()).toEqual([{ current_stage: 1 }]);
  });

  it('stays without a previous session, and never leaves the track', async () => {
    await run({ scored: [{ exercise_id: 'pullup', goal_id: 'pull', values: [10, 10, 10] }] });
    expect(updates()).toEqual([]);

    db.fake.reset();
    await run({ goals: [userGoal('pull', 3)], scored: [{ exercise_id: 'archer', goal_id: 'pull', values: [10] }], history: prev([10], 'archer') });
    expect(updates()).toEqual([]);

    db.fake.reset();
    await run({ goals: [userGoal('pull', 1)], scored: [{ exercise_id: 'neg', goal_id: 'pull', values: [1] }], history: prev([1], 'neg') });
    expect(updates()).toEqual([]);
  });

  it('excludes the workout being scored from the previous-session lookup', async () => {
    await run({
      scored: [{ exercise_id: 'pullup', goal_id: 'pull', values: [10, 10, 10] }],
      history: [{ exercise_id: 'pullup', workout_id: 'w-now', finished_at: '2026-12-09T00:00:00Z', values: [10, 10, 10] }, ...prev([6, 6, 6])],
    });
    expect(updates()).toEqual([]);
  });

  it('lowers a stage when the current exercise was swapped away as too hard', async () => {
    await run({ scored: [{ exercise_id: 'pullup', goal_id: 'pull', status: 'swapped', swap_reason: 'too_hard' }] });
    expect(updates()).toEqual([{ current_stage: 1 }]);
  });

  it('does not lower for other swap reasons, or below stage 1', async () => {
    await run({ scored: [{ exercise_id: 'pullup', goal_id: 'pull', status: 'swapped', swap_reason: 'no_equipment' }] });
    await run({ scored: [{ exercise_id: 'pullup', goal_id: 'pull', status: 'swapped', swap_reason: 'uncomfortable' }] });
    await run({ goals: [userGoal('pull', 1)], scored: [{ exercise_id: 'neg', goal_id: 'pull', status: 'swapped', swap_reason: 'too_hard' }] });
    expect(updates()).toEqual([]);
  });

  it('changes each goal at most once per workout', async () => {
    await run({
      scored: [
        { exercise_id: 'pullup', goal_id: 'pull', status: 'swapped', swap_reason: 'too_hard' },
        { exercise_id: 'pullup', goal_id: 'pull', values: [10, 10, 10] },
      ],
      history: prev([10, 10, 10]),
    });
    expect(updates()).toEqual([{ current_stage: 1 }]);
  });

  it('ignores accessories, lowered stages and goals that are not active', async () => {
    await run({
      scored: [
        { exercise_id: 'pullup', goal_id: 'pull', values: [10, 10], role: 'accessory' },
        { exercise_id: 'neg', goal_id: 'pull', values: [10, 10] },        // stage 1, goal is at 2
        { exercise_id: 'pullup', goal_id: 'other', values: [10, 10] },
        { exercise_id: 'pullup', goal_id: null, values: [10, 10] },
      ],
      history: [...prev([10, 10]), ...prev([10, 10], 'neg')],
    });
    expect(updates()).toEqual([]);
  });

  it('scores the done and swapped exercises of this workout only', async () => {
    await run({});
    const scored = db.fake.log.find((q) => q.table === 'workout_exercises' && !isHistoryQuery(q))!;
    expect(hasFilter(scored, 'eq', 'workout_id', 'w-now')).toBe(true);
    expect(hasFilter(scored, 'in', 'status', ['done', 'swapped'])).toBe(true);
  });
});

// ── closeStaleWorkouts ──────────────────────────────────────────────────────

describe('closeStaleWorkouts', () => {
  it('marks this user\'s in-progress workouts older than 3 hours as partial', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-09T12:00:00Z'));
    try {
      await closeStaleWorkouts(USER);
    } finally {
      vi.useRealTimers();
    }
    const [q] = db.fake.queries('workouts', 'update');
    expect(q.payload).toEqual({ status: 'partial', finished_at: '2026-12-09T12:00:00.000Z' });
    expect(hasFilter(q, 'eq', 'user_id', USER)).toBe(true);
    expect(hasFilter(q, 'eq', 'status', 'in_progress')).toBe(true);
    expect(hasFilter(q, 'lt', 'started_at', '2026-12-09T09:00:00.000Z')).toBe(true);
  });
});
