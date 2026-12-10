'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { loadPeriod } from '@/lib/training/period';
import { spend } from '@/lib/coins/coins';
import { MAX_BONUS_PAUSE, PRICES } from '@/lib/coins/rules';

function back(result: string): never {
  for (const p of ['/coins', '/today', '/period', '/profile', '/progress']) revalidatePath(p);
  redirect(`/coins?r=${result}`);
}

/** One more pause day in the current period. */
export async function buyPauseDay() {
  const userId = await requireUserId();
  const { active } = await loadPeriod(userId);
  if (!active) back('noPeriod');
  if (active!.bonusPauseDays >= MAX_BONUS_PAUSE) back('maxPause');
  const n = active!.bonusPauseDays + 1;
  const left = await spend(userId, PRICES.pause, 'pause', `pause:${active!.id}:${n}`);
  if (left === null) back('poor');
  await supabaseAdmin.from('training_periods').update({ bonus_pause_days: n }).eq('id', active!.id).eq('user_id', userId);
  back('pause');
}

/** The golden aura around the avatar (a one-time purchase). */
export async function buyAura() {
  const userId = await requireUserId();
  const left = await spend(userId, PRICES.aura, 'item', 'item:aura');
  back(left === null ? 'poor' : 'aura');
}
