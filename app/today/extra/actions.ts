'use server';

import { redirect } from 'next/navigation';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { todaysLocation } from '@/lib/training/location';
import { closeStaleWorkouts } from '@/lib/training/plan';
import { createExtraWorkout } from '@/lib/training/extraPlan';
import { isExtraKind, isLevel } from '@/lib/training/extra';

/** Starts the add-on the user picked, at the level they picked. */
export async function startExtra(formData: FormData) {
  const user = { id: await requireUserId() };
  const kind = formData.get('kind');
  const level = formData.get('level');
  if (!isExtraKind(kind) || !isLevel(level)) return;
  await closeStaleWorkouts(user.id);
  const { data: open } = await supabaseAdmin
    .from('workouts').select('*, workout_exercises(workout_sets(actual_value))').eq('user_id', user.id).eq('status', 'in_progress')
    .order('started_at', { ascending: false }).limit(1).maybeSingle();
  if (open) {
    // An extra workout opened and left before any set: the user changed their
    // mind, so it is replaced by the new pick. Anything with a logged set is kept.
    const logged = (open.workout_exercises ?? []).some((e: { workout_sets: { actual_value: number | null }[] }) => e.workout_sets.some((s) => s.actual_value != null));
    const isExtra = typeof open.style === 'string' && open.style.startsWith('extra:');
    if (!isExtra || logged) redirect(`/workout/${open.id}`);
    await supabaseAdmin.from('workouts').delete().eq('id', open.id).eq('user_id', user.id);
  }
  const { t } = await getI18n();
  const x = t.styles.extra;
  const id = await createExtraWorkout(user.id, kind, level, x.note(x.names[kind], x.levels[level]), await todaysLocation(user.id));
  redirect(id ? `/workout/${id}` : `/today/extra?level=${level}`);
}
