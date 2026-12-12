import { notFound, redirect } from 'next/navigation';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { localName } from '@/lib/i18n/dictionaries';
import { fits, lastPerformances, loadContent, loadFitContext, openAccessories } from '@/lib/training/plan';
import { bestSets, loadHistory } from '@/lib/training/history';
import type { ExerciseRole, ExerciseStatus, MeasureType } from '@/types';
import WorkoutRunner, { type RunnerExercise } from './WorkoutRunner';
import { guideFor } from '@/lib/exercises/library';
import { parseLook } from '@/lib/avatar';
import { PER_HAND } from '@/lib/training/styles';
import { ownedFor } from '@/lib/training/loads';
import { pairExercises } from '@/lib/training/supersets';
import { loadPlaces } from '@/lib/training/location';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

export default async function WorkoutPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await requireUserId();

  const { data: workout } = await supabaseAdmin
    .from('workouts').select('*').eq('id', id).eq('user_id', userId).maybeSingle();
  if (!workout) notFound();
  if (workout.status !== 'in_progress') redirect(`/workout/${id}/done`);

  const { locale, t } = await getI18n();
  const [{ data: rows }, { stages, exById, accessories, pools }, fit, { data: goals }, { data: goalNames }, history, { data: profile }] = await Promise.all([
    supabaseAdmin.from('workout_exercises').select('*, workout_sets(*)').eq('workout_id', id).order('position'),
    loadContent(),
    loadFitContext(userId, workout.location_id),
    supabaseAdmin.from('user_goals').select('goal_id, current_stage').eq('user_id', userId).is('archived_at', null),
    supabaseAdmin.from('goals').select('id, name, name_he'),
    loadHistory(userId),
    supabaseAdmin.from('profiles').select('avatar').eq('id', userId).maybeSingle(),
  ]);

  const lasts = await lastPerformances(userId, (rows ?? []).map((r) => r.exercise_id), id);
  const bests = bestSets(history, id);
  const trackName = new Map((goalNames ?? []).map((g) => [g.id as string, localName(g, locale)]));

  const exercises: RunnerExercise[] = [];
  for (const row of rows ?? []) {
    const ex = exById.get(row.exercise_id);
    if (!ex) continue;
    const stage = stages.find((s) => s.goal_id === row.goal_id && s.exercise_id === row.exercise_id);
    const goalStage = goals?.find((g) => g.goal_id === row.goal_id)?.current_stage ?? 1;
    const last = lasts.get(row.exercise_id) ?? null;

    const role = (row.role ?? 'main') as ExerciseRole;
    const accessory = role === 'accessory';
    const pooled = role === 'tabata' || role === 'extra';
    const poolName = role === 'tabata' ? 'tabata' : pools.find((p) => p.pool !== 'tabata' && p.exercise_id === row.exercise_id)?.pool;
    // Today's planned value of this goal's main exercise gates the harder accessories.
    const main = (rows ?? []).find((r) => r.goal_id === row.goal_id && r.role !== 'accessory' && r.status !== 'swapped');
    const mainPlanned = (main?.workout_sets as { planned_value: number | null }[] | undefined)?.[0]?.planned_value ?? null;
    const taken = new Set((rows ?? []).filter((r) => r.status !== 'swapped').map((r) => r.exercise_id as string));
    const alternatives: RunnerExercise['alternatives'] = pooled
      ? pools
        .filter((p) => p.pool === poolName && !taken.has(p.exercise_id) && fits(exById.get(p.exercise_id)!, fit.ctx))
        .map((p) => ({ exerciseId: p.exercise_id, name: localName(exById.get(p.exercise_id)!, locale), stage: null }))
      : accessory
      ? openAccessories(row.goal_id, goalStage, mainPlanned, accessories, exById, fit.ctx)
        .filter((a) => !taken.has(a.exercise_id))
        .map((a) => ({ exerciseId: a.exercise_id, name: localName(exById.get(a.exercise_id)!, locale), stage: null }))
      : stages
        .filter((s) => s.goal_id === row.goal_id && s.stage <= goalStage && s.exercise_id !== row.exercise_id)
        .sort((a, b) => b.stage - a.stage)
        .flatMap((s) => {
          const alt = exById.get(s.exercise_id);
          return alt && fits(alt, fit.ctx) ? [{ exerciseId: alt.id, name: localName(alt, locale), stage: s.stage }] : [];
        });

    exercises.push({
      id:          row.id,
      name:        localName(ex, locale),
      track:       row.goal_id ? trackName.get(row.goal_id) ?? '' : '',
      standard:    (locale === 'he' && ex.standard_he) || ex.standard || '',
      tips:        locale === 'en' ? ex.tips ?? '' : '',
      bodyAreas:   ex.body_areas,
      measure:     ex.measure_type as MeasureType,
      stage:       accessory || pooled ? null : stage?.stage ?? null,
      accessory:   accessory || pooled,
      role,
      loaded:      Boolean(ex.loaded),
      weightStep:  ex.weight_step ?? 2.5,
      perHand:     PER_HAND.has(ex.id),
      owned:       ownedFor(ex.equipment, fit.inventory),
      minWeight:   ex.equipment.includes('barbell') ? 20 : 0,
      status:      row.status as ExerciseStatus,
      restSeconds: row.rest_seconds,
      sets: (row.workout_sets as { id: string; set_number: number; planned_value: number | null; actual_value: number | null; planned_weight?: number | string | null; actual_weight?: number | string | null }[])
        .sort((a, b) => a.set_number - b.set_number)
        .map((s) => ({
          id: s.id, number: s.set_number, planned: s.planned_value ?? row.target_min, actual: s.actual_value,
          plannedWeight: s.planned_weight == null ? null : Number(s.planned_weight),
          actualWeight: s.actual_weight == null ? null : Number(s.actual_weight),
        })),
      lastBest:    last ? Math.max(...last.values) : null,
      bestEver:    bests.get(row.exercise_id) ?? null,
      alternatives,
      exerciseId:  ex.id,
      primaryDb:   ex.primary_muscle ?? null,
      guide:       guideFor(ex.id, locale, ex),
      why:         accessory || pooled ? t.runner.whyAccessory : t.runner.whyBody(stage?.stage ?? null),
    });
  }

  // Supersets: pairs of different muscles, worked out from the exercises themselves.
  if (workout.supersets) {
    const live = exercises.filter((e) => e.status !== 'swapped' && e.status !== 'skipped');
    const place = (await loadPlaces(userId)).find((pl) => (workout.location_id ? pl.id === workout.location_id : pl.isDefault));
    const partner = pairExercises(live.map((e) => {
      const ex = exById.get(e.exerciseId)!;
      return { id: e.id, muscle: ex.primary_muscle, secondary: ex.secondary_muscles ?? [], tabata: e.role === 'tabata', equipment: ex.equipment };
    }), place?.stationsClose === true);
    for (const e of exercises) e.partner = partner.get(e.id) ?? null;
  }

  return (
    <div className="min-h-dvh bg-ink">
      <main className="mx-auto max-w-[480px]">
        <WorkoutRunner
          workoutId={id}
          startedAt={workout.started_at}
          exercises={exercises}
          locale={locale}
          areas={t.areas}
          look={parseLook(profile?.avatar)}
        />
      </main>
    </div>
  );
}
