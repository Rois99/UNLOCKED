'use server';

import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isBodyGoal, isIntensity, isStyle } from '@/lib/training/styles';
import { isSplit } from '@/lib/training/split';

/** Saves the default style and the general goal. */
export async function savePrefs(formData: FormData): Promise<{ ok: boolean }> {
  const userId = await requireUserId();
  const style = String(formData.get('style') ?? '');
  const goal = String(formData.get('body_goal') ?? '');
  if (!isStyle(style) || (goal && !isBodyGoal(goal))) return { ok: false };
  const { error } = await supabaseAdmin.from('training_prefs').upsert({
    user_id: userId, style, body_goal: goal || null, updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false };
  // The split column comes with its own migration: saved apart, so style and goal save before it ran.
  const split = String(formData.get('split') ?? '');
  if (isSplit(split)) {
    const r = await supabaseAdmin.from('training_prefs').update({ split }).eq('user_id', userId);
    if (r.error && split !== 'auto') return { ok: false };
  }
  // Intensity: its own migration too.
  const intensity = String(formData.get('intensity') ?? '');
  if (isIntensity(intensity)) {
    const r = await supabaseAdmin.from('training_prefs').update({ intensity }).eq('user_id', userId);
    if (r.error && intensity !== 'normal') return { ok: false };
  }
  revalidatePath('/today');
  revalidatePath('/today/plan');
  revalidatePath('/style');
  return { ok: true };
}
