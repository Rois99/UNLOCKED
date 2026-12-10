/**
 * The user's training period and pauses. Server-only (service role);
 * callers verify the user first.
 */
import { cache } from 'react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { loadHistory, loadWeekPlan } from '@/lib/training/history';
import { workoutsPerWeek } from '@/lib/social/streak';
import { isoOf, pausedWeekOffsets, periodState, totalPauseDays, type Pause, type PeriodState } from '@/lib/training/periodRules';

export type ActivePeriod = { id: string; weeks: number; daysPerWeek: number; startedOn: string; bonusPauseDays: number; state: PeriodState };
export type ClosedPeriod = { id: string; weeks: number; savedWeeks: number; pauseDays: number; startedOn: string; closedOn: string };
export type PeriodView = {
  active:  ActivePeriod | null;
  pauses:  (Pause & { id: string; periodId: string })[];
  closed:  ClosedPeriod[];
  /** Week offsets (0 = this week) frozen by a pause, for the streaks. */
  frozen:  Set<number>;
};

/** Loads the period, closing it first when its last week is over (it becomes an achievement). */
export const loadPeriod = cache(async (userId: string): Promise<PeriodView> => {
  const [{ data: periods }, { data: pauseRows }, history] = await Promise.all([
    supabaseAdmin.from('training_periods').select('*').eq('user_id', userId).order('started_on', { ascending: false }),
    supabaseAdmin.from('period_pauses').select('id, period_id, starts_on, ends_on').eq('user_id', userId).order('starts_on'),
    loadHistory(userId),
  ]);
  const pauses = (pauseRows ?? []).map((p) => ({ id: p.id, periodId: p.period_id, startsOn: p.starts_on, endsOn: p.ends_on }));
  const now = new Date();
  const perWeek = workoutsPerWeek(history, 60, now);

  let active: ActivePeriod | null = null;
  const row = (periods ?? []).find((p) => p.status === 'active');
  if (row) {
    const own = pauses.filter((p) => p.periodId === row.id);
    const bonusPauseDays = row.bonus_pause_days ?? 0;
    const state = periodState({ startedOn: row.started_on, weeks: row.weeks, daysPerWeek: row.days_per_week, bonusPauseDays }, own, perWeek, now);
    if (state.finished) {
      await supabaseAdmin.from('training_periods').update({
        status: 'completed', saved_weeks: state.saved, pause_days: totalPauseDays(own), closed_on: isoOf(now),
      }).eq('id', row.id);
      row.status = 'completed';
      row.saved_weeks = state.saved;
      row.pause_days = totalPauseDays(own);
      row.closed_on = isoOf(now);
    } else {
      active = { id: row.id, weeks: row.weeks, daysPerWeek: row.days_per_week, startedOn: row.started_on, bonusPauseDays, state };
    }
  }

  const closed = (periods ?? []).filter((p) => p.status === 'completed').map((p) => ({
    id: p.id, weeks: p.weeks, savedWeeks: p.saved_weeks ?? 0, pauseDays: p.pause_days ?? 0, startedOn: p.started_on, closedOn: p.closed_on,
  }));
  return { active, pauses, closed, frozen: pausedWeekOffsets(pauses, now) };
});

/** Weekly plan size for a new period: the user's training days. */
export async function planDays(userId: string): Promise<number> {
  return (await loadWeekPlan(userId)).days.length;
}
