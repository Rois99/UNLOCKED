import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BodyArea, Exercise, Feedback, ProgressionStage, UserGoal } from '@/types';
import { createFakeSupabase, hasFilter, type Query } from '@/test/fakeSupabase';

const db = vi.hoisted(() => ({ fake: null as unknown as ReturnType<typeof createFakeSupabase> }));
vi.mock('@/lib/supabase-admin', async () => {
  const { createFakeSupabase } = await import('@/test/fakeSupabase');
  db.fake = createFakeSupabase();
  return { supabaseAdmin: db.fake.client };
});

const plan = await import('./plan');
const { fits, pickStage, lastPerformances, lastPerformance, createWorkout, insertExercise, applyProgression, closeStaleWorkouts, loadFitContext } = plan;

// ── Fixtures ────────────────────────────────────────────────────────────────

const USER = 'user-1';

function exercise(id: string, over: Partial<Exercise> = {}): Exercise {
  return {
    id, name: id, goal_id: null, measure_type: 'reps' as Exercise['measure_type'], primary_muscle: 'back',
    secondary_muscles: [], body_areas: [], equipment: [], difficulty: null, standard: null, tips: null, video_url: null,
    ...over,
  };
}

function stage(goal_id: string, n: number, exercise_id: string, over: Partial<ProgressionStage> = {}): ProgressionStage {
  return {
    goal_id, stage: n, exercise_id, sets: 3, target_min: 5, target_max: 10, rest_seconds: 90,
    advance_rule: null, regress_rule: null, notes: null, ...over,
  };
}

function userGoal(goal_id: string, current_stage: number, over: Partial<UserGoal> = {}): UserGoal {
  return {
    id: `ug-${goal_id}`, user_id: USER, goal_id, priority: 1, kind: 'trophy', skill_id: null, exercise_id: null,
    target_value: null, current_stage, created_at: '2026-01-01T00:00:00Z', archived_at: null, ...over,
  };
}

type HistoryRow = {
  exercise_id: string;
  workout_id: string;
  finished_at: string | null;
  values: (number | null)[];
  feedback?: Feedback | null;
  workoutFeedback?: Feedback | null;
};

function historyRow(h: HistoryRow) {
  return {
    exercise_id: h.exercise_id,
    workout_id: h.workout_id,
    feedback: h.feedback ?? null,
    workouts: { user_id: USER, status: 'completed', finished_at: h.finished_at, feedback: h.workoutFeedback ?? null },
    // Deliberately reversed so tests prove sets are ordered by set_number.
    workout_sets: h.values.map((v, i) => ({ set_number: i + 1, actual_value: v })).reverse(),
  };
}

type World = {
  goals?: UserGoal[];
  stages?: ProgressionStage[];
  exercises?: Exercise[];
  location?: { id: string; equipment: string[] } | null;
  frozen?: BodyArea[];
  history?: HistoryRow[];
  hasPriorWorkout?: boolean;
  doneExercises?: { exercise_id: string; goal_id: string | null; values: (number | null)[] }[];
  workoutInsertError?: string;
};

const isHistoryQuery = (q: Query) => q.table === 'workout_exercises' && q.op === 'select' && q.columns?.startsWith('exercise_id');

function setWorld(w: World) {
  let weCounter = 0;
  db.fake.respond((q) => {
    if (q.op === 'select') {
      switch (q.table) {
        case 'user_goals':         return { data: w.goals ?? [] };
        case 'progression_stages': return { data: w.stages ?? [] };
        case 'exercises':          return { data: w.exercises ?? [] };
        case 'training_locations': return { data: w.location ?? null };
        case 'frozen_areas':       return { data: (w.frozen ?? []).map((area) => ({ area })) };
        case 'workouts':           return { data: w.hasPriorWorkout ? [{ id: 'old' }] : [] };
        case 'workout_exercises':
          if (isHistoryQuery(q)) return { data: (w.history ?? []).map(historyRow) };
          return {
            data: (w.doneExercises ?? []).map((d) => ({
              exercise_id: d.exercise_id, goal_id: d.goal_id, workout_sets: d.values.map((v) => ({ actual_value: v })),
            })),
          };
      }
    }
    if (q.op === 'insert' && q.table === 'workouts') {
      return w.workoutInsertError ? { error: { message: w.workoutInsertError } } : { data: { id: 'w-new' } };
    }
    if (q.op === 'insert' && q.table === 'workout_exercises') return { data: { id: `we-${++weCounter}` } };
    return undefined;
  });
}

const texts = {
  first: 'FIRST',
  keep: 'KEEP',
  easier: (ex: string) => `EASIER:${ex}`,
  lowerStage: (ex: string) => `LOWER:${ex}`,
};
const exName = (ex: Exercise) => ex.name;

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
    const r = pickStage(userGoal('pull', 3), stages, exById, open);
    expect(r).toMatchObject({ stage: { stage: 3 }, exercise: { id: 'ex3' }, lowered: false });
  });

  it('never picks a harder stage than the current one', () => {
    const r = pickStage(userGoal('pull', 2), stages, exById, open);
    expect(r?.stage.stage).toBe(2);
  });

  it('falls back to the nearest easier stage that fits and marks it lowered', () => {
    const r = pickStage(userGoal('pull', 3), stages, exById, { equipment: null, frozen: ['wrist'] });
    expect(r).toMatchObject({ stage: { stage: 2 }, exercise: { id: 'ex2' }, lowered: true });
  });

  it('skips several stages when needed', () => {
    const r = pickStage(userGoal('pull', 3), stages, exById, { equipment: [], frozen: ['wrist'] });
    expect(r).toMatchObject({ stage: { stage: 1 }, exercise: { id: 'ex1' }, lowered: true });
  });

  it('skips stages whose exercise is missing from the content', () => {
    const r = pickStage(userGoal('pull', 2), [stage('pull', 1, 'ex1'), stage('pull', 2, 'ghost')], exById, open);
    expect(r).toMatchObject({ stage: { stage: 1 }, lowered: true });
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

// ── loadFitContext ──────────────────────────────────────────────────────────

describe('loadFitContext', () => {
  it('uses the default location and active frozen areas', async () => {
    setWorld({ location: { id: 'loc1', equipment: ['bar'] }, frozen: ['knee'] });
    const r = await loadFitContext(USER);
    expect(r).toEqual({ locationId: 'loc1', ctx: { equipment: ['bar'], frozen: ['knee'] } });
    const [loc] = db.fake.queries('training_locations');
    expect(hasFilter(loc, 'eq', 'is_default', true)).toBe(true);
    const [frozen] = db.fake.queries('frozen_areas');
    expect(hasFilter(frozen, 'is', 'released_at', null)).toBe(true);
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
        { exercise_id: 'a', workout_id: 'w1', finished_at: '2026-11-01T10:00:00Z', values: [1, 1, 1] },
        { exercise_id: 'a', workout_id: 'w3', finished_at: '2026-11-20T10:00:00Z', values: [8, null, 6], feedback: 'easy' },
        { exercise_id: 'a', workout_id: 'w2', finished_at: '2026-11-10T10:00:00Z', values: [5, 5, 5] },
        { exercise_id: 'b', workout_id: 'w2', finished_at: '2026-11-10T10:00:00Z', values: [3], workoutFeedback: 'hard' },
      ],
    });
    const r = await lastPerformances(USER, ['a', 'b']);
    expect(r.get('a')).toEqual({ values: [8, 6], feedback: 'easy', workoutFeedback: null });
    expect(r.get('b')).toEqual({ values: [3], feedback: null, workoutFeedback: 'hard' });
  });

  it('skips the excluded workout, unfinished workouts and performances with no values', async () => {
    setWorld({
      history: [
        { exercise_id: 'a', workout_id: 'current', finished_at: '2026-11-30T10:00:00Z', values: [9] },
        { exercise_id: 'a', workout_id: 'open', finished_at: null, values: [9] },
        { exercise_id: 'a', workout_id: 'empty', finished_at: '2026-11-20T10:00:00Z', values: [null, null] },
        { exercise_id: 'a', workout_id: 'old', finished_at: '2026-11-01T10:00:00Z', values: [4, 4] },
      ],
    });
    const r = await lastPerformances(USER, ['a'], 'current');
    expect(r.get('a')?.values).toEqual([4, 4]);
  });

  it('lastPerformance returns null when there is no history', async () => {
    setWorld({});
    expect(await lastPerformance(USER, 'a')).toBeNull();
  });
});

// ── createWorkout ───────────────────────────────────────────────────────────

describe('createWorkout', () => {
  const base: World = {
    goals: [userGoal('pull', 2)],
    stages: [stage('pull', 1, 'row'), stage('pull', 2, 'pullup', { sets: 4, target_min: 3, target_max: 8 })],
    exercises: [exercise('row'), exercise('pullup', { equipment: ['bar'] })],
    location: { id: 'home', equipment: ['bar'] },
  };

  const plannedSets = () => db.fake.queries('workout_sets', 'insert').map((q) => q.payload as { planned_value: number; set_number: number }[]);
  const workoutInsert = () => db.fake.queries('workouts', 'insert')[0].payload as Record<string, unknown>;

  it('plans the stage minimum for a first-time user and explains it', async () => {
    setWorld(base);
    const id = await createWorkout(USER, texts, exName);
    expect(id).toBe('w-new');
    expect(workoutInsert()).toMatchObject({
      user_id: USER, status: 'in_progress', generator: 'rules', location_id: 'home', explanation: 'FIRST',
    });
    const [sets] = plannedSets();
    expect(sets).toHaveLength(4);
    expect(sets.map((s) => s.set_number)).toEqual([1, 2, 3, 4]);
    expect(sets.every((s) => s.planned_value === 3)).toBe(true);
    expect(db.fake.queries('workout_exercises', 'insert')[0].payload).toMatchObject({
      workout_id: 'w-new', position: 10, exercise_id: 'pullup', goal_id: 'pull', planned_sets: 4, target_min: 3, target_max: 8,
    });
  });

  it('builds on the best set of the last performance', async () => {
    setWorld({ ...base, hasPriorWorkout: true, history: [{ exercise_id: 'pullup', workout_id: 'w1', finished_at: '2026-12-01T00:00:00Z', values: [6, 5, 4] }] });
    await createWorkout(USER, texts, exName);
    expect(plannedSets()[0][0].planned_value).toBe(6);
    expect(workoutInsert().explanation).toBe('KEEP');
  });

  it('adds one rep when the exercise felt easy, and says so', async () => {
    setWorld({ ...base, hasPriorWorkout: true, history: [{ exercise_id: 'pullup', workout_id: 'w1', finished_at: '2026-12-01T00:00:00Z', values: [6], feedback: 'easy' }] });
    await createWorkout(USER, texts, exName);
    expect(plannedSets()[0][0].planned_value).toBe(7);
    expect(workoutInsert().explanation).toBe('EASIER:pullup');
  });

  it('also treats an easy whole workout as easy', async () => {
    setWorld({ ...base, history: [{ exercise_id: 'pullup', workout_id: 'w1', finished_at: '2026-12-01T00:00:00Z', values: [6], workoutFeedback: 'easy' }] });
    await createWorkout(USER, texts, exName);
    expect(plannedSets()[0][0].planned_value).toBe(7);
  });

  it('clamps the plan to the stage range', async () => {
    setWorld({ ...base, history: [{ exercise_id: 'pullup', workout_id: 'w1', finished_at: '2026-12-01T00:00:00Z', values: [8], feedback: 'easy' }] });
    await createWorkout(USER, texts, exName);
    expect(plannedSets()[0][0].planned_value).toBe(8);

    db.fake.reset();
    setWorld({ ...base, history: [{ exercise_id: 'pullup', workout_id: 'w1', finished_at: '2026-12-01T00:00:00Z', values: [1] }] });
    await createWorkout(USER, texts, exName);
    expect(plannedSets()[0][0].planned_value).toBe(3);
  });

  it('drops to an easier stage when the current one does not fit, and says so', async () => {
    setWorld({ ...base, location: { id: 'park', equipment: [] } });
    await createWorkout(USER, texts, exName);
    expect(db.fake.queries('workout_exercises', 'insert')[0].payload).toMatchObject({ exercise_id: 'row', target_min: 5 });
    expect(workoutInsert().explanation).toBe('LOWER:row');
  });

  it('adds one exercise per goal in priority order and skips goals with nothing that fits', async () => {
    setWorld({
      ...base,
      goals: [userGoal('pull', 2, { priority: 1 }), userGoal('legs', 1, { priority: 2 }), userGoal('push', 1, { priority: 3 })],
      stages: [...base.stages!, stage('push', 1, 'pushup'), stage('legs', 1, 'pistol')],
      exercises: [...base.exercises!, exercise('pushup'), exercise('pistol', { body_areas: ['knee'] })],
      frozen: ['knee'],
    });
    await createWorkout(USER, texts, exName);
    const inserted = db.fake.queries('workout_exercises', 'insert').map((q) => q.payload as { exercise_id: string; position: number });
    expect(inserted.map((p) => [p.exercise_id, p.position])).toEqual([['pullup', 10], ['pushup', 20]]);
    expect(hasFilter(db.fake.queries('user_goals')[0], 'order', 'priority')).toBe(true);
  });

  it('throws when the workout cannot be created', async () => {
    setWorld({ ...base, workoutInsertError: 'boom' });
    await expect(createWorkout(USER, texts, exName)).rejects.toThrow('boom');
    expect(db.fake.queries('workout_exercises', 'insert')).toHaveLength(0);
  });
});

// ── insertExercise ──────────────────────────────────────────────────────────

describe('insertExercise', () => {
  it('records what it replaces and creates one set row per planned set', async () => {
    setWorld({});
    const id = await insertExercise('w1', 30, 'ex', null, { sets: 2, target_min: 1, target_max: 5, rest_seconds: 60 }, 4, 'we-old');
    expect(id).toBe('we-1');
    expect(db.fake.queries('workout_exercises', 'insert')[0].payload).toMatchObject({ replaces_id: 'we-old', goal_id: null, position: 30 });
    expect(db.fake.queries('workout_sets', 'insert')[0].payload).toEqual([
      { workout_exercise_id: 'we-1', set_number: 1, planned_value: 4 },
      { workout_exercise_id: 'we-1', set_number: 2, planned_value: 4 },
    ]);
  });

  it('throws without inserting sets when the exercise insert fails', async () => {
    db.fake.respond((q) => (q.op === 'insert' ? { error: { message: 'nope' } } : undefined));
    await expect(insertExercise('w1', 10, 'ex', null, { sets: 1, target_min: 1, target_max: 1, rest_seconds: 0 }, 1)).rejects.toThrow('nope');
    expect(db.fake.queries('workout_sets')).toHaveLength(0);
  });
});

// ── applyProgression ────────────────────────────────────────────────────────

describe('applyProgression', () => {
  const stages = [stage('pull', 1, 'neg'), stage('pull', 2, 'pullup'), stage('pull', 3, 'archer')];
  const prev = (values: number[]) => [{ exercise_id: 'pullup', workout_id: 'w-prev', finished_at: '2026-12-01T00:00:00Z', values }];
  const stageUpdates = () => db.fake.queries('user_goals', 'update').map((q) => q.payload);

  async function run(w: Partial<World>) {
    setWorld({ goals: [userGoal('pull', 2)], stages, ...w });
    await applyProgression(USER, 'w-now');
  }

  it('moves up a stage after two sessions at the stage maximum', async () => {
    await run({ doneExercises: [{ exercise_id: 'pullup', goal_id: 'pull', values: [10, 10, 12] }], history: prev([10, 10, 10]) });
    expect(stageUpdates()).toEqual([{ current_stage: 3 }]);
    expect(hasFilter(db.fake.queries('user_goals', 'update')[0], 'eq', 'id', 'ug-pull')).toBe(true);
  });

  it('excludes the workout being scored from the previous-session lookup', async () => {
    await run({
      doneExercises: [{ exercise_id: 'pullup', goal_id: 'pull', values: [10, 10, 10] }],
      history: [
        { exercise_id: 'pullup', workout_id: 'w-now', finished_at: '2026-12-09T00:00:00Z', values: [10, 10, 10] },
        ...prev([6, 6, 6]),
      ],
    });
    expect(stageUpdates()).toEqual([]);
  });

  it('stays when only one of the two sessions hit the maximum', async () => {
    await run({ doneExercises: [{ exercise_id: 'pullup', goal_id: 'pull', values: [10, 10, 10] }], history: prev([10, 9, 10]) });
    expect(stageUpdates()).toEqual([]);
  });

  it('stays when there is no previous session', async () => {
    await run({ doneExercises: [{ exercise_id: 'pullup', goal_id: 'pull', values: [10, 10, 10] }] });
    expect(stageUpdates()).toEqual([]);
  });

  it('does not move past the last stage', async () => {
    await run({
      goals: [userGoal('pull', 3)],
      doneExercises: [{ exercise_id: 'archer', goal_id: 'pull', values: [10, 10] }],
      history: [{ exercise_id: 'archer', workout_id: 'w-prev', finished_at: '2026-12-01T00:00:00Z', values: [10, 10] }],
    });
    expect(stageUpdates()).toEqual([]);
  });

  it('moves down a stage after two sessions below the minimum', async () => {
    await run({ doneExercises: [{ exercise_id: 'pullup', goal_id: 'pull', values: [6, 4, 5] }], history: prev([5, 5, 3]) });
    expect(stageUpdates()).toEqual([{ current_stage: 1 }]);
  });

  it('counts a set with no logged value as below the minimum', async () => {
    await run({ doneExercises: [{ exercise_id: 'pullup', goal_id: 'pull', values: [6, null] }], history: prev([4]) });
    expect(stageUpdates()).toEqual([{ current_stage: 1 }]);
  });

  it('never moves below stage 1', async () => {
    await run({
      goals: [userGoal('pull', 1)],
      doneExercises: [{ exercise_id: 'neg', goal_id: 'pull', values: [1] }],
      history: [{ exercise_id: 'neg', workout_id: 'w-prev', finished_at: '2026-12-01T00:00:00Z', values: [1] }],
    });
    expect(stageUpdates()).toEqual([]);
  });

  it('ignores exercises from a lowered stage, unknown goals and archived goals', async () => {
    await run({
      doneExercises: [
        { exercise_id: 'neg', goal_id: 'pull', values: [10, 10] },       // stage 1, goal is at 2
        { exercise_id: 'pullup', goal_id: 'other', values: [10, 10] },   // goal not active
        { exercise_id: 'pullup', goal_id: null, values: [10, 10] },      // swapped-in extra
      ],
      history: [
        { exercise_id: 'neg', workout_id: 'w-prev', finished_at: '2026-12-01T00:00:00Z', values: [10, 10] },
        ...prev([10, 10]),
      ],
    });
    expect(stageUpdates()).toEqual([]);
  });

  it('only scores exercises marked done in this workout', async () => {
    await run({});
    const scored = db.fake.log.find((q) => q.table === 'workout_exercises' && !isHistoryQuery(q))!;
    expect(hasFilter(scored, 'eq', 'workout_id', 'w-now')).toBe(true);
    expect(hasFilter(scored, 'eq', 'status', 'done')).toBe(true);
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
