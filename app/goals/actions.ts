'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';

async function activeIds(userId: string): Promise<string[]> {
  const { data } = await supabaseAdmin.from('user_goals').select('id').eq('user_id', userId).is('archived_at', null).order('priority');
  return (data ?? []).map((g) => g.id as string);
}

async function setOrder(userId: string, ids: string[]) {
  const { error } = await supabaseAdmin.rpc('set_goal_order', { p_user: userId, p_ids: ids });
  if (error) throw new Error(error.message);
}

function done(error?: string) {
  for (const p of ['/goals', '/today', '/progress', '/profile']) revalidatePath(p);
  redirect(error ? `/goals?e=${error}` : '/goals');
}

/** Moves a goal one place up (toward primary) or down. */
export async function moveGoal(goalId: string, dir: 'up' | 'down') {
  const userId = await requireUserId();
  const ids = await activeIds(userId);
  const i = ids.indexOf(goalId);
  const j = dir === 'up' ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= ids.length) done();
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await setOrder(userId, ids);
  done();
}

/** Archives a goal (history stays) and closes its open attempt. The last goal can't be removed. */
export async function removeGoal(goalId: string) {
  const userId = await requireUserId();
  const ids = await activeIds(userId);
  if (!ids.includes(goalId)) done();
  if (ids.length <= 1) done('last');
  await supabaseAdmin.from('user_goals').update({ archived_at: new Date().toISOString() }).eq('id', goalId).eq('user_id', userId);
  await supabaseAdmin.from('attempts').update({ status: 'cancelled' }).eq('user_goal_id', goalId).eq('status', 'scheduled');
  await setOrder(userId, ids.filter((id) => id !== goalId));
  done();
}

/**
 * Adds a goal at the lowest priority. A trophy goal names one of the track's
 * trophies; a personal goal is the track's top exercise and a number. The
 * starting stage is what the user says they can do now (the first workout
 * corrects it, as after onboarding).
 */
export async function addGoal(formData: FormData) {
  const userId = await requireUserId();
  const goalId = String(formData.get('goal') ?? '');
  const choice = String(formData.get('choice') ?? '');
  const count  = Number(formData.get('count'));

  const [ids, { data: existing }, { data: track }] = await Promise.all([
    activeIds(userId),
    supabaseAdmin.from('user_goals').select('goal_id').eq('user_id', userId).is('archived_at', null),
    supabaseAdmin.from('progression_stages').select('stage, exercise_id').eq('goal_id', goalId).order('stage'),
  ]);
  if (ids.length >= 4) done('full');
  if ((existing ?? []).some((g) => g.goal_id === goalId) || !track || track.length === 0) done('goal');
  // At or above the top stage's minimum: start there, with that number as the baseline.
  // Below it: the easier stage the user picked.
  if (!Number.isInteger(count) || count < 0 || count > 999) done('count');
  // A trophy's own exercise is the top of the question: "50 squats" starts no higher than squats.
  let topStage = track![track!.length - 1];
  if (choice.startsWith('trophy:')) {
    const { data: sk } = await supabaseAdmin.from('skills').select('exercise_id').eq('id', choice.slice('trophy:'.length)).maybeSingle();
    topStage = track!.find((s) => s.exercise_id === sk?.exercise_id) ?? topStage;
  }
  const { data: topRow } = await supabaseAdmin.from('progression_stages').select('target_min').eq('goal_id', goalId).eq('stage', topStage.stage).maybeSingle();
  const atTop = count >= (topRow?.target_min ?? 1);
  const stage = atTop ? topStage.stage : Number(formData.get('stage'));
  if (!Number.isInteger(stage) || stage < 1 || stage > topStage.stage) done('goal');
  const baseline = atTop && count > 0 ? { baseline_value: count, baseline_at: new Date().toISOString() } : {};

  const priority = ids.length + 1;
  let row: Record<string, unknown>;
  if (choice.startsWith('trophy:')) {
    const skillId = choice.slice('trophy:'.length);
    const { data: skill } = await supabaseAdmin.from('skills').select('id, exercises!inner(goal_id)').eq('id', skillId).maybeSingle();
    if (!skill || (skill.exercises as unknown as { goal_id: string }).goal_id !== goalId) done('goal');
    row = { kind: 'trophy', skill_id: skillId };
  } else {
    const target = Number(formData.get('target'));
    if (!Number.isInteger(target) || target < 1 || target > 999) done('target');
    row = { kind: 'personal', exercise_id: track![track!.length - 1].exercise_id, target_value: target };
  }

  const { error } = await supabaseAdmin.from('user_goals').insert({ user_id: userId, goal_id: goalId, priority, current_stage: stage, ...baseline, ...row });
  done(error ? 'goal' : undefined);
}
