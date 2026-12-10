/** Attempt days: a planned, filmed try at a goal's target. Server-only. */
import { cache } from 'react';
import { supabaseAdmin } from '@/lib/supabase-admin';

export type Attempt = {
  id: string; userGoalId: string; exerciseId: string; target: number; scheduledDate: string;
  status: 'scheduled' | 'passed' | 'failed' | 'cancelled'; result: number | null; finishedAt: string | null;
};

type Row = {
  id: string; user_goal_id: string; exercise_id: string; target_value: number; scheduled_date: string;
  status: Attempt['status']; result_value: number | null; finished_at: string | null;
};

const toAttempt = (r: Row): Attempt => ({
  id: r.id, userGoalId: r.user_goal_id, exerciseId: r.exercise_id, target: r.target_value,
  scheduledDate: r.scheduled_date, status: r.status, result: r.result_value, finishedAt: r.finished_at,
});

/** Every attempt of the user, newest first. */
export const loadAttempts = cache(async (userId: string): Promise<Attempt[]> => {
  const { data } = await supabaseAdmin
    .from('attempts')
    .select('id, user_goal_id, exercise_id, target_value, scheduled_date, status, result_value, finished_at')
    .eq('user_id', userId)
    .order('scheduled_date', { ascending: false });
  return ((data ?? []) as Row[]).map(toAttempt);
});

/** Whole days from today (server-local) to a YYYY-MM-DD date; negative = past. */
export function daysUntil(date: string, now = new Date()): number {
  const [y, m, d] = date.split('-').map(Number);
  const target = new Date(y, m - 1, d).getTime();
  const today  = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((target - today) / 86_400_000);
}
