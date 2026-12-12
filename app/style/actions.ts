'use server';

import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isBodyGoal, isStyle } from '@/lib/training/styles';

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
  revalidatePath('/today');
  revalidatePath('/today/plan');
  revalidatePath('/style');
  return { ok: true };
}
