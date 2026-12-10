/** Pure weekly-streak helpers for training partners (unit-tested). */
import { weekStart } from '@/lib/progress';
import type { HistoryWorkout } from '@/lib/training/history';

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Workouts finished per week, index 0 = this week, 1 = last week, … */
export function workoutsPerWeek(history: HistoryWorkout[], weeks: number, now = new Date()): number[] {
  const start = weekStart(now).getTime();
  const counts = new Array(weeks).fill(0);
  for (const w of history) {
    const t = Date.parse(w.finishedAt);
    const k = t >= start ? 0 : Math.floor((start - t) / WEEK) + 1;
    if (k < weeks) counts[k]++;
  }
  return counts;
}

/**
 * Consecutive weeks (ending now) in which both reached their plan. The
 * current week counts once both reach it and never breaks the streak while
 * it is still open. A week in which either partner paused is frozen: it
 * neither counts nor breaks the streak.
 */
export function sharedStreak(
  mine: number[], theirs: number[], myPlan: number | readonly number[], theirPlan: number | readonly number[],
  frozen: ReadonlySet<number> = new Set(),
): number {
  const at = (p: number | readonly number[], k: number) => (typeof p === 'number' ? p : p[k] ?? p[0] ?? 0);
  if (at(myPlan, 0) === 0 || at(theirPlan, 0) === 0) return 0;
  const met = (k: number) => at(myPlan, k) > 0 && at(theirPlan, k) > 0 && (mine[k] ?? 0) >= at(myPlan, k) && (theirs[k] ?? 0) >= at(theirPlan, k);
  let streak = met(0) && !frozen.has(0) ? 1 : 0;
  for (let k = 1; k < mine.length; k++) {
    if (frozen.has(k)) continue;
    if (!met(k)) break;
    streak++;
  }
  return streak;
}
