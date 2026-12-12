/**
 * The user's finished workouts with every logged set, read once per request
 * and shared by Today, Progress, the Done screen and the partner screen.
 * Server-only (service role); callers verify the user first.
 */
import { cache } from 'react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { weekStart, type FinishedWorkout } from '@/lib/progress';
import type { Weekday } from '@/types';

export type HistorySet      = { value: number; loggedAt: string };
export type HistoryExercise = { exerciseId: string; sets: HistorySet[] };
export type HistoryWorkout  = {
  id:            string;
  scheduledDate: string;          // YYYY-MM-DD
  startedAt:     string | null;
  finishedAt:    string;
  exercises:     HistoryExercise[];   // done exercises only, Tabata blocks left out (their values are seconds of work)
  /** Exercises done as Tabata blocks, for rotation only. */
  tabata?:       string[];
};

type Row = {
  id: string; scheduled_date: string; started_at: string | null; finished_at: string | null;
  workout_exercises: { exercise_id: string; status: string; role?: string | null; workout_sets: { actual_value: number | null; logged_at: string }[] }[];
};

/** Finished (completed or partial) workouts of the last ~13 months, oldest first. */
export const loadHistory = cache(async (userId: string): Promise<HistoryWorkout[]> => {
  const since = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000).toISOString();
  const { data } = await supabaseAdmin
    .from('workouts')
    .select('id, scheduled_date, started_at, finished_at, workout_exercises(*, workout_sets(actual_value, logged_at))')
    .eq('user_id', userId)
    .in('status', ['completed', 'partial'])
    .not('finished_at', 'is', null)
    .gte('finished_at', since)
    .order('finished_at', { ascending: true });

  return ((data ?? []) as Row[]).map((w) => ({
    id:            w.id,
    scheduledDate: w.scheduled_date,
    startedAt:     w.started_at,
    finishedAt:    w.finished_at!,
    tabata: w.workout_exercises.filter((e) => e.status === 'done' && e.role === 'tabata').map((e) => e.exercise_id),
    exercises: w.workout_exercises
      .filter((e) => e.status === 'done' && e.role !== 'tabata')
      .map((e) => ({
        exerciseId: e.exercise_id,
        sets: e.workout_sets
          .filter((s): s is { actual_value: number; logged_at: string } => s.actual_value !== null)
          .map((s) => ({ value: s.actual_value, loggedAt: s.logged_at })),
      })),
  }));
});

/** The shape lib/progress works with. */
export function toFinished(history: HistoryWorkout[]): FinishedWorkout[] {
  return history.map((w) => ({
    id: w.id, started_at: w.startedAt, finished_at: w.finishedAt,
    exercises: w.exercises.map((e) => ({ exercise_id: e.exerciseId, values: e.sets.map((s) => s.value) })),
  }));
}

/** Best single set per exercise, excluding one workout (e.g. the one just finished). */
export function bestSets(history: HistoryWorkout[], excludeWorkoutId?: string): Map<string, number> {
  const best = new Map<string, number>();
  for (const w of history) {
    if (w.id === excludeWorkoutId) continue;
    for (const e of w.exercises) {
      for (const s of e.sets) if (s.value > (best.get(e.exerciseId) ?? -1)) best.set(e.exerciseId, s.value);
    }
  }
  return best;
}

/** This week's training days: the week's override if there is one, else the schedule. */
export type WeekPlan = {
  days: Weekday[]; minutes: number;
  /** The next regular workout covers two days (merged). */
  mergePending: boolean;
  /** Merged workouts done this week: each counts twice in the split. */
  mergedDone: number;
  /** The merge columns exist (their migration ran). */
  mergeReady: boolean;
  /** The day the merge freed (put back when it is cancelled; null before its migration). */
  mergeDrop: number | null;
  /** The day the merged workout is on (null: the next workout, as before its migration). */
  mergeInto: number | null;
};
export const loadWeekPlan = cache(async (userId: string): Promise<WeekPlan> => {
  const sunday = isoDate(weekStart(new Date()));
  const [{ data: schedule }, { data: override }] = await Promise.all([
    supabaseAdmin.from('user_schedules').select('training_days, session_minutes').eq('user_id', userId).maybeSingle(),
    supabaseAdmin.from('schedule_overrides').select('*').eq('user_id', userId).eq('week_start', sunday).maybeSingle(),
  ]);
  const days = ((override?.training_days ?? schedule?.training_days ?? []) as Weekday[]).slice().sort((a, b) => a - b);
  // The merge columns: probed apart, so the plan works before their migration.
  const { error: noMerge } = await supabaseAdmin.from('schedule_overrides').select('merge_pending').limit(1);
  return {
    days, minutes: (schedule?.session_minutes as number | undefined) ?? 45,
    mergePending: Boolean(override?.merge_pending), mergedDone: Number(override?.merged_done ?? 0), mergeReady: !noMerge,
    mergeDrop: typeof override?.merge_drop === 'number' ? override.merge_drop : null,
    mergeInto: typeof override?.merge_into === 'number' ? override.merge_into : null,
  };
});

/** Next week's plan (from Sunday): its own override row, else the regular schedule. */
export const loadNextWeek = cache(async (userId: string): Promise<{ days: Weekday[]; mergePending: boolean; mergeDrop: number | null; mergeInto: number | null; start: string }> => {
  const next = new Date(weekStart(new Date()).getTime() + 7 * 86_400_000 + 3_600_000 * 3);
  const start = isoDate(weekStart(next));
  const [{ data: schedule }, { data: override }] = await Promise.all([
    supabaseAdmin.from('user_schedules').select('training_days').eq('user_id', userId).maybeSingle(),
    supabaseAdmin.from('schedule_overrides').select('*').eq('user_id', userId).eq('week_start', start).maybeSingle(),
  ]);
  const days = ((override?.training_days ?? schedule?.training_days ?? []) as Weekday[]).slice().sort((a, b) => a - b);
  return {
    days, mergePending: Boolean(override?.merge_pending), start,
    mergeDrop: typeof override?.merge_drop === 'number' ? override.merge_drop : null,
    mergeInto: typeof override?.merge_into === 'number' ? override.merge_into : null,
  };
});

/**
 * Planned workouts per week offset (0 = this week … 103), so a one-week
 * change (an override, a waived workout) only affects its own week's streak.
 * Weeks without an override use the current schedule.
 */
export const loadPlannedWeeks = cache(async (userId: string): Promise<number[]> => {
  const now = new Date();
  const sunday = weekStart(now);
  const oldest = new Date(sunday.getTime() - 103 * 7 * 86_400_000);
  const [{ data: schedule }, { data: overrides }] = await Promise.all([
    supabaseAdmin.from('user_schedules').select('training_days').eq('user_id', userId).maybeSingle(),
    supabaseAdmin.from('schedule_overrides').select('week_start, training_days').eq('user_id', userId).gte('week_start', isoDate(oldest)),
  ]);
  const base = ((schedule?.training_days ?? []) as number[]).length;
  const weeks = new Array<number>(104).fill(base);
  for (const o of overrides ?? []) {
    const [y, m, d] = (o.week_start as string).split('-').map(Number);
    const k = Math.round((sunday.getTime() - new Date(y, m - 1, d).getTime()) / (7 * 86_400_000));
    if (k >= 0 && k < 104) weeks[k] = (o.training_days as number[]).length;
  }
  return weeks;
});

/** YYYY-MM-DD of a date in server-local time. */
export function isoDate(d: Date): string {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
