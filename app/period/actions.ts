'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isoDate } from '@/lib/training/history';
import { loadPeriod, planDays } from '@/lib/training/period';
import { PERIOD_WEEKS, addDays, canPause } from '@/lib/training/periodRules';

function done(error?: string) {
  for (const p of ['/period', '/today', '/progress', '/profile', '/partner']) revalidatePath(p);
  redirect(error ? `/period?e=${error}` : '/period');
}

/** Starts a period of N weeks at the current weekly plan. */
export async function startPeriod(formData: FormData) {
  const userId = await requireUserId();
  const weeks = Number(formData.get('weeks'));
  if (!(PERIOD_WEEKS as readonly number[]).includes(weeks)) done('weeks');
  const days = await planDays(userId);
  if (days === 0) done('plan');
  const { active } = await loadPeriod(userId);
  if (active) done();
  const { error } = await supabaseAdmin.from('training_periods').insert({
    user_id: userId, weeks, days_per_week: days, started_on: isoDate(new Date()),
  });
  done(error ? 'save' : undefined);
}

/** A pause of N days from a start date (today or later), inside the 15% allowance. */
export async function addPause(formData: FormData) {
  const userId = await requireUserId();
  const days = Number(formData.get('days'));
  const startsOn = String(formData.get('from') ?? '');
  const today = isoDate(new Date());
  if (!Number.isInteger(days) || days < 1 || !/^\d{4}-\d{2}-\d{2}$/.test(startsOn)) done('pause');
  const { active, pauses } = await loadPeriod(userId);
  if (!active) done('noPeriod');
  const next = { startsOn, endsOn: addDays(startsOn, days - 1) };
  const own = pauses.filter((p) => p.periodId === active!.id);
  if (!canPause({ startedOn: active!.startedOn, weeks: active!.weeks, daysPerWeek: active!.daysPerWeek, bonusPauseDays: active!.bonusPauseDays }, own, next, today)) done('pause');
  await supabaseAdmin.from('period_pauses').insert({ period_id: active!.id, user_id: userId, starts_on: next.startsOn, ends_on: next.endsOn });
  done();
}

/** Ends a pause early (back today) or drops one that has not started. Past days stay in the history. */
export async function endPause(pauseId: string) {
  const userId = await requireUserId();
  const { data: p } = await supabaseAdmin.from('period_pauses').select('id, starts_on, ends_on').eq('id', pauseId).eq('user_id', userId).maybeSingle();
  if (!p) done();
  const today = isoDate(new Date());
  if (p!.starts_on >= today) await supabaseAdmin.from('period_pauses').delete().eq('id', p!.id);
  else if (p!.ends_on >= today) await supabaseAdmin.from('period_pauses').update({ ends_on: addDays(today, -1) }).eq('id', p!.id);
  done();
}

/** Ends the period early, without blame. It is not counted as an achievement. */
export async function endPeriod() {
  const userId = await requireUserId();
  const { active } = await loadPeriod(userId);
  if (active) {
    await supabaseAdmin.from('training_periods').update({ status: 'ended', closed_on: isoDate(new Date()) }).eq('id', active.id);
  }
  done();
}
