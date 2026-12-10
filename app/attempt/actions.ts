'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isoDate } from '@/lib/training/history';
import { nextAttemptAllowed } from '@/lib/training/rules';

/** The goal with its measured exercise and target, only if it is the user's. */
async function ownGoal(userId: string, goalId: string) {
  const { data } = await supabaseAdmin
    .from('user_goals')
    .select('id, kind, skill_id, exercise_id, target_value, skills(exercise_id, target_value)')
    .eq('id', goalId).eq('user_id', userId).is('archived_at', null).maybeSingle();
  if (!data) throw new Error('Goal not found');
  const skill = data.skills as unknown as { exercise_id: string | null; target_value: number | null } | null;
  const exerciseId = data.kind === 'trophy' ? skill?.exercise_id : data.exercise_id;
  const target     = data.kind === 'trophy' ? skill?.target_value : data.target_value;
  if (!exerciseId || !target) throw new Error('Goal has no measurable target');
  return { ...data, exerciseId, target };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Sets (or moves) the attempt day for a goal: today up to 60 days ahead. */
export async function scheduleAttempt(goalId: string, formData: FormData) {
  const userId = await requireUserId();
  const date = String(formData.get('date') ?? '');
  const today = isoDate(new Date());
  const max = isoDate(new Date(Date.now() + 60 * 86_400_000));
  if (!DATE.test(date) || date < today || date > max) throw new Error('Invalid date');
  const goal = await ownGoal(userId, goalId);
  const earliest = await earliestAttemptDate(userId, goal.exerciseId);
  if (earliest && date < earliest) throw new Error('Too soon after the last attempt');

  const { data: open } = await supabaseAdmin
    .from('attempts').select('id').eq('user_goal_id', goal.id).eq('status', 'scheduled').maybeSingle();
  if (open) {
    await supabaseAdmin.from('attempts').update({ scheduled_date: date, target_value: goal.target }).eq('id', open.id);
  } else {
    await supabaseAdmin.from('attempts').insert({
      user_id: userId, user_goal_id: goal.id, exercise_id: goal.exerciseId, target_value: goal.target, scheduled_date: date,
    });
  }
  revalidatePath('/today');
  revalidatePath(`/attempt/${goalId}`);
}

/** At most one attempt per exercise every ATTEMPT_MIN_GAP_DAYS (framework load rules). */
async function earliestAttemptDate(userId: string, exerciseId: string): Promise<string | null> {
  const { data: last } = await supabaseAdmin
    .from('attempts').select('scheduled_date').eq('user_id', userId).eq('exercise_id', exerciseId)
    .in('status', ['passed', 'failed']).order('scheduled_date', { ascending: false }).limit(1).maybeSingle();
  return nextAttemptAllowed(last?.scheduled_date ?? null);
}

export async function cancelAttempt(goalId: string) {
  const userId = await requireUserId();
  await supabaseAdmin.from('attempts').update({ status: 'cancelled' })
    .eq('user_goal_id', goalId).eq('user_id', userId).eq('status', 'scheduled');
  revalidatePath('/today');
  revalidatePath(`/attempt/${goalId}`);
}

/**
 * Saves the result of today's attempt. Reaching the target on a trophy goal
 * unlocks its skill and opens the trophy screen; otherwise the result is
 * kept as a measurement and the user returns to the attempt screen.
 */
export async function logAttempt(goalId: string, formData: FormData) {
  const userId = await requireUserId();
  const value = Number(formData.get('value'));
  if (!Number.isInteger(value) || value < 0 || value > 999) throw new Error('Invalid value');
  const goal = await ownGoal(userId, goalId);

  const { data: open } = await supabaseAdmin
    .from('attempts').select('id, scheduled_date, target_value')
    .eq('user_goal_id', goal.id).eq('status', 'scheduled').maybeSingle();
  if (!open || open.scheduled_date > isoDate(new Date())) throw new Error('No attempt today');

  const passed = value >= open.target_value;
  await supabaseAdmin.from('attempts').update({
    status: passed ? 'passed' : 'failed', result_value: value, finished_at: new Date().toISOString(),
  }).eq('id', open.id);

  revalidatePath('/today');
  revalidatePath('/profile');
  if (passed && goal.kind === 'trophy' && goal.skill_id) {
    const { data: has } = await supabaseAdmin.from('user_unlocked_skills').select('skill_id')
      .eq('user_id', userId).eq('skill_id', goal.skill_id).maybeSingle();
    if (has) {
      await supabaseAdmin.from('user_unlocked_skills').update({ verified_at: new Date().toISOString() })
        .eq('user_id', userId).eq('skill_id', goal.skill_id);
    } else {
      await supabaseAdmin.from('user_unlocked_skills').insert({ user_id: userId, skill_id: goal.skill_id });
    }
    redirect(`/trophy/${goal.skill_id}?new=1`);
  }
  redirect(passed ? '/today' : `/attempt/${goalId}`);
}
