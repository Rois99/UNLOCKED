'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { localName } from '@/lib/i18n/dictionaries';
import {
  applyProgression, closeStaleWorkouts, createWorkout, fits, insertExercise, loadContent, lastPerformances, loadFitContext, openAccessories,
} from '@/lib/training/plan';
import { todaysLocation } from '@/lib/training/location';
import { todaysVariant, todaysSupersets } from '@/lib/training/prefs';
import { isVariant } from '@/lib/training/styles';
import { accessoryValue } from '@/lib/training/rules';
import type { BodyArea, EndReason, Feedback, SwapReason } from '@/types';

const AREAS: BodyArea[]       = ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle', 'neck'];
const FEEDBACK: Feedback[]    = ['easy', 'ok', 'hard'];
const REASONS: SwapReason[]   = ['no_equipment', 'too_hard', 'uncomfortable'];
const END_REASONS: EndReason[] = ['out_of_time', 'tired', 'pain', 'other'];

async function requireUser() {
  const user = { id: await requireUserId() };
  return user;
}

/** Loads a workout only if it belongs to the user. */
async function ownWorkout(userId: string, workoutId: string) {
  const { data } = await supabaseAdmin.from('workouts').select('*').eq('id', workoutId).eq('user_id', userId).maybeSingle();
  if (!data) throw new Error('Workout not found');
  return data;
}

/** Loads a workout exercise only if its workout belongs to the user. */
async function ownExercise(userId: string, weId: string) {
  const { data } = await supabaseAdmin
    .from('workout_exercises')
    .select('*, workouts!inner(user_id, status, location_id)')
    .eq('id', weId)
    .eq('workouts.user_id', userId)
    .maybeSingle();
  if (!data) throw new Error('Exercise not found');
  return data;
}

/** Opens today's workout, or the one already in progress. `short` starts the short version. */
export async function startWorkout(formData?: FormData) {
  const user = await requireUser();
  await closeStaleWorkouts(user.id);

  const { data: open } = await supabaseAdmin
    .from('workouts').select('id').eq('user_id', user.id).eq('status', 'in_progress')
    .order('started_at', { ascending: false }).limit(1).maybeSingle();
  if (open) redirect(`/workout/${open.id}`);

  // Starting a workout answers the partner's push.
  await supabaseAdmin.from('partner_nudges').update({ seen_at: new Date().toISOString() }).eq('to_id', user.id).is('seen_at', null);

  const { locale, t } = await getI18n();
  const short = formData?.get('short') === '1';
  // The workout picked on the preview, else today's pick, else the default style.
  const asked = formData?.get('variant');
  const variant = isVariant(asked) ? asked : await todaysVariant();
  const supersets = formData?.get('ss') != null ? formData.get('ss') === '1' : await todaysSupersets();
  const id = await createWorkout(user.id, t.planTexts, (ex) => localName(ex, locale), {
    short, locationId: await todaysLocation(user.id), language: locale === 'he' ? 'he' : 'en', variant, styleTexts: t.styles.plan, supersets,
  });
  redirect(`/workout/${id}`);
}

/** Saves the actual value of one set; marks the exercise done when every set is logged. */
export async function logSet(setId: string, value: number, weight?: number | null) {
  const user = await requireUser();
  if (!Number.isInteger(value) || value < 0 || value > 999) throw new Error('Invalid value');
  if (weight != null && (!Number.isFinite(weight) || weight < 0 || weight > 999)) throw new Error('Invalid weight');

  const { data: set } = await supabaseAdmin
    .from('workout_sets')
    .select('id, workout_exercise_id, workout_exercises!inner(workout_id, workouts!inner(user_id))')
    .eq('id', setId)
    .eq('workout_exercises.workouts.user_id', user.id)
    .maybeSingle();
  if (!set) throw new Error('Set not found');

  await supabaseAdmin.from('workout_sets').update({
    actual_value: value, logged_at: new Date().toISOString(),
    // Only weighted sets send a weight, and those exist only after the styles migration.
    ...(weight != null ? { actual_weight: Math.round(weight * 10) / 10 } : {}),
  }).eq('id', setId);

  const { data: sets } = await supabaseAdmin.from('workout_sets').select('actual_value').eq('workout_exercise_id', set.workout_exercise_id);
  if ((sets ?? []).every((s) => s.actual_value !== null)) {
    await supabaseAdmin.from('workout_exercises').update({ status: 'done' }).eq('id', set.workout_exercise_id);
  }
  revalidatePath('/workout');
}

export async function skipExercise(weId: string) {
  const user = await requireUser();
  await ownExercise(user.id, weId);
  await supabaseAdmin.from('workout_exercises').update({ status: 'skipped' }).eq('id', weId);
  revalidatePath('/workout');
}

/**
 * Replaces an exercise with one from the same goal at the same or an easier
 * stage. Only "too hard" counts toward lowering difficulty (recorded on the row).
 */
export async function swapExercise(weId: string, reason: SwapReason, newExerciseId: string) {
  const user = await requireUser();
  if (!REASONS.includes(reason)) throw new Error('Invalid reason');
  const we = await ownExercise(user.id, weId);

  const [{ stages, exById, accessories, pools }, fit, { data: goal }] = await Promise.all([
    loadContent(),
    loadFitContext(user.id, (we.workouts as { location_id: string | null }).location_id),
    supabaseAdmin.from('user_goals').select('current_stage').eq('user_id', user.id).eq('goal_id', we.goal_id).is('archived_at', null).maybeSingle(),
  ]);
  const ex = exById.get(newExerciseId);

  // A Tabata block or a general-goal extra swaps within its own pool.
  if (we.role === 'tabata' || we.role === 'extra') {
    const poolName = we.role === 'tabata' ? 'tabata' : pools.find((p) => p.pool !== 'tabata' && p.exercise_id === we.exercise_id)?.pool;
    const entry = pools.find((p) => p.pool === poolName && p.exercise_id === newExerciseId);
    if (!entry || !ex || !fits(ex, fit.ctx)) throw new Error('Not an allowed alternative');
    const stage = we.role === 'tabata'
      ? { sets: we.planned_sets, target_min: we.target_min, target_max: we.target_max, rest_seconds: we.rest_seconds }
      : { sets: we.planned_sets, target_min: entry.target_min, target_max: entry.target_max, rest_seconds: we.rest_seconds };
    await supabaseAdmin.from('workout_exercises').update({ status: 'swapped', swap_reason: reason }).eq('id', weId);
    await insertExercise(we.workout_id, we.position + 1, newExerciseId, null, stage, stage.target_min, weId, we.role,
      ex.loaded ? ex.start_weight ?? null : null);
    revalidatePath('/workout');
    return;
  }

  // An accessory swaps for another accessory of the same goal.
  if (we.role === 'accessory') {
    const acc = openAccessories(we.goal_id, goal?.current_stage ?? 1, undefined, accessories, exById, fit.ctx)
      .find((a) => a.exercise_id === newExerciseId);
    if (!acc) throw new Error('Not an allowed alternative');
    // Same start as the planner: its last session, or a share of today's main exercise.
    const [{ data: main }, lasts] = await Promise.all([
      supabaseAdmin.from('workout_exercises').select('exercise_id, workout_sets(planned_value)')
        .eq('workout_id', we.workout_id).eq('goal_id', we.goal_id).eq('role', 'main').neq('status', 'swapped').limit(1).maybeSingle(),
      lastPerformances(user.id, [newExerciseId], we.workout_id),
    ]);
    const last = lasts.get(newExerciseId) ?? null;
    const mainEx = main ? exById.get(main.exercise_id) : undefined;
    const sameMeasure = mainEx && ex && mainEx.measure_type.startsWith('reps') === ex.measure_type.startsWith('reps');
    const planned = accessoryValue({
      last: last ? Math.max(...last.values) : null,
      feltEasy: Boolean(last && (last.feedback === 'easy' || last.workoutFeedback === 'easy')),
      mainPlanned: sameMeasure ? (main!.workout_sets as { planned_value: number | null }[])[0]?.planned_value ?? null : null,
      scale: acc.scale, range: acc,
    });
    await supabaseAdmin.from('workout_exercises').update({ status: 'swapped', swap_reason: reason }).eq('id', weId);
    // A weighted alternative starts from its last weight, or its start weight.
    const lastW = await lastPerformances(user.id, [newExerciseId], we.workout_id, true).catch(() => new Map());
    const weight = ex?.loaded ? lastW.get(newExerciseId)?.weight ?? ex.start_weight ?? null : null;
    await insertExercise(we.workout_id, we.position + 1, newExerciseId, we.goal_id, acc, planned, weId, 'accessory', weight);
    revalidatePath('/workout');
    return;
  }

  const target = stages.find((s) => s.goal_id === we.goal_id && s.exercise_id === newExerciseId);
  if (!target || !ex || !fits(ex, fit.ctx) || target.stage > (goal?.current_stage ?? 1)) throw new Error('Not an allowed alternative');

  await supabaseAdmin.from('workout_exercises').update({ status: 'swapped', swap_reason: reason }).eq('id', weId);
  await insertExercise(we.workout_id, we.position + 1, newExerciseId, we.goal_id, target, target.target_min, weId);
  revalidatePath('/workout');
}

/** Freezes a body area and skips the remaining exercises that involve it. */
export async function reportPain(workoutId: string, area: BodyArea) {
  const user = await requireUser();
  if (!AREAS.includes(area)) throw new Error('Invalid area');
  await ownWorkout(user.id, workoutId);

  const { data: active } = await supabaseAdmin
    .from('frozen_areas').select('id').eq('user_id', user.id).eq('area', area).is('released_at', null).maybeSingle();
  if (!active) {
    await supabaseAdmin.from('frozen_areas').insert({ user_id: user.id, area, source: 'pain_report' });
  }

  const { data: pending } = await supabaseAdmin
    .from('workout_exercises').select('id, exercises(body_areas)').eq('workout_id', workoutId).eq('status', 'pending');
  const affected = (pending ?? [])
    .filter((p) => ((p.exercises as unknown as { body_areas: string[] } | null)?.body_areas ?? []).includes(area))
    .map((p) => p.id);
  if (affected.length > 0) {
    await supabaseAdmin.from('workout_exercises').update({ status: 'skipped' }).in('id', affected);
  }
  revalidatePath('/workout');
}

/** Sets logged and planned in a workout (skipped and swapped-out exercises left out of the plan). */
async function setCounts(workoutId: string): Promise<{ done: number; planned: number }> {
  const { data } = await supabaseAdmin
    .from('workout_exercises').select('status, workout_sets(actual_value)').eq('workout_id', workoutId);
  let done = 0, planned = 0;
  for (const e of data ?? []) {
    const sets = (e.workout_sets ?? []) as { actual_value: number | null }[];
    const logged = sets.filter((x) => x.actual_value !== null).length;
    done += logged;
    planned += e.status === 'skipped' || e.status === 'swapped' ? logged : sets.length;
  }
  return { done, planned };
}

/**
 * Throws the workout away as if it never started (Roi: a workout stopped
 * before half of it is not kept at all). The sets go with it (cascade).
 */
export async function cancelWorkout(workoutId: string) {
  const user = await requireUser();
  await ownWorkout(user.id, workoutId);
  await supabaseAdmin.from('workouts').delete().eq('id', workoutId).eq('user_id', user.id).eq('status', 'in_progress');
  revalidatePath('/today');
  revalidatePath('/week');
  redirect('/today');
}

/**
 * Ends the workout: completed when nothing is pending. Stopped early: kept as
 * partial (only the logged sets count, so the week shows what was missed and
 * an extra workout can make it up) from half the planned sets, thrown away
 * under half.
 */
export async function finishWorkout(workoutId: string, endReason?: EndReason) {
  const user = await requireUser();
  await ownWorkout(user.id, workoutId);
  if (endReason && !END_REASONS.includes(endReason)) throw new Error('Invalid reason');

  const { data: pending } = await supabaseAdmin
    .from('workout_exercises').select('id').eq('workout_id', workoutId).eq('status', 'pending');
  const status = (pending ?? []).length === 0 ? 'completed' : 'partial';
  if (status === 'partial') {
    const { done, planned } = await setCounts(workoutId);
    if (done * 2 < planned) return cancelWorkout(workoutId);
  }

  await supabaseAdmin.from('workouts').update({
    status, finished_at: new Date().toISOString(), end_reason: endReason ?? null,
  }).eq('id', workoutId);
  redirect(`/workout/${workoutId}/done`);
}

/** Saves how the workout felt, then moves goals between stages. */
export async function saveFeedback(workoutId: string, feedback: Feedback, note: string, hardExerciseIds: string[]) {
  const user = await requireUser();
  if (!FEEDBACK.includes(feedback)) throw new Error('Invalid feedback');
  await ownWorkout(user.id, workoutId);

  await supabaseAdmin.from('workouts').update({ feedback, note: note.trim().slice(0, 1000) || null }).eq('id', workoutId);
  if (hardExerciseIds.length > 0) {
    await supabaseAdmin.from('workout_exercises').update({ feedback: 'hard' }).eq('workout_id', workoutId).in('id', hardExerciseIds);
  }
  await applyProgression(user.id, workoutId);
  redirect('/today');
}

/** Answer to the "help improve" ask on the Done screen. Either answer counts as one ask. */
export async function answerImprovementAsk(workoutId: string, yes: boolean) {
  const user = await requireUser();
  const { data: c } = await supabaseAdmin.from('consents').select('improvement_asks').eq('user_id', user.id).maybeSingle();
  const asks = Math.min(3, (c?.improvement_asks ?? 0) + 1);
  const now = new Date().toISOString();
  await supabaseAdmin.from('consents').upsert({
    user_id: user.id, improvement_asks: asks,
    ...(yes ? { improvement_consent_at: now, improvement_consent_revoked_at: null } : {}),
  });
  revalidatePath(`/workout/${workoutId}/done`);
}
