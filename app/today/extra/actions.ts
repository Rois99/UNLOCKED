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
    .from('workouts').select('id').eq('user_id', user.id).eq('status', 'in_progress')
    .order('started_at', { ascending: false }).limit(1).maybeSingle();
  if (open) redirect(`/workout/${open.id}`);
  const { t } = await getI18n();
  const x = t.styles.extra;
  const id = await createExtraWorkout(user.id, kind, level, x.note(x.names[kind], x.levels[level]), await todaysLocation(user.id));
  redirect(id ? `/workout/${id}` : `/today/extra?level=${level}`);
}
