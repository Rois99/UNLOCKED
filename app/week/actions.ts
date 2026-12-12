'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isoDate, loadHistory, loadWeekPlan } from '@/lib/training/history';
import { weekStart } from '@/lib/progress';
import { moveDay, weekBalance } from '@/lib/training/rules';

function parseDays(formData: FormData): number[] {
  return [...new Set(formData.getAll('day').map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b) => a - b);
}

function done(to = '/week') {
  for (const p of ['/week', '/today', '/progress', '/profile', '/partner']) revalidatePath(p);
  redirect(to);
}

async function setThisWeek(userId: string, days: number[]) {
  await supabaseAdmin.from('schedule_overrides').upsert({ user_id: userId, week_start: isoDate(weekStart(new Date())), training_days: days });
}

/** The days of this week only, or from now on (then this week's change is dropped). */
export async function saveWeek(formData: FormData) {
  const userId = await requireUserId();
  const days = parseDays(formData);
  if (days.length === 0) done('/week?e=empty');
  if (formData.get('scope') === 'always') {
    await supabaseAdmin.from('user_schedules').update({ training_days: days }).eq('user_id', userId);
    await supabaseAdmin.from('schedule_overrides').delete().eq('user_id', userId).eq('week_start', isoDate(weekStart(new Date())));
  } else {
    await setThisWeek(userId, days);
  }
  done();
}

/** Moves today's workout to a later day this week. */
export async function moveToday(formData: FormData) {
  const userId = await requireUserId();
  const to = Number(formData.get('to'));
  const today = new Date().getDay();
  if (!Number.isInteger(to) || to <= today || to > 6) done('/week?e=move');
  const plan = await loadWeekPlan(userId);
  await setThisWeek(userId, moveDay(plan.days, today, to));
  done('/today');
}

/** Uses a suggested arrangement of this week's days. */
export async function applyDays(days: number[]) {
  const userId = await requireUserId();
  const clean = [...new Set(days)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort((a, b) => a - b);
  if (clean.length === 0) done('/week?e=empty');
  await setThisWeek(userId, clean);
  done('/today');
}

/**
 * Busy week: two of the remaining workouts become one longer one. The week
 * loses a day (the last planned one still ahead, else a missed one) and the
 * next regular workout covers two days of the split.
 */
export async function mergeTwo(formData?: FormData) {
  const userId = await requireUserId();
  const now = new Date();
  const sunday = weekStart(now).getTime();
  const [plan, history] = await Promise.all([loadWeekPlan(userId), loadHistory(userId)]);
  if (!plan.mergeReady || plan.mergePending) done('/week');
  const doneDays = [...new Set(history.filter((w) => Date.parse(w.finishedAt) >= sunday).map((w) => new Date(w.finishedAt).getDay()))];
  const today = now.getDay();
  const bal = weekBalance(plan.days.length, doneDays, today, doneDays.includes(today));
  if (bal.owed < 2) done('/week');
  const ahead = plan.days.filter((d) => d > today && !doneDays.includes(d));
  const missed = plan.days.find((d) => d < today && !doneDays.includes(d));
  // The day the user picked to free (e.g. a busy Sunday), else the last one ahead.
  const asked = Number(formData?.get('drop'));
  const pickable = plan.days.filter((d) => !doneDays.includes(d));
  const drop = pickable.includes(asked as never) ? asked : ahead.length > 0 ? ahead[ahead.length - 1] : missed;
  if (drop === undefined) done('/week');
  await supabaseAdmin.from('schedule_overrides').upsert({
    user_id: userId, week_start: isoDate(weekStart(now)), training_days: plan.days.filter((d) => d !== drop), merge_pending: true,
  });
  done('/today');
}

/** Cancels a merge not used yet (the dropped day is added back by hand). */
export async function cancelMerge() {
  const userId = await requireUserId();
  await supabaseAdmin.from('schedule_overrides').update({ merge_pending: false }).eq('user_id', userId).eq('week_start', isoDate(weekStart(new Date())));
  done('/week');
}

/**
 * Fewer days left than workouts: lets one workout go this week without
 * breaking the streak (the week's plan shrinks by one).
 */
export async function waiveOne() {
  const userId = await requireUserId();
  const now = new Date();
  const sunday = weekStart(now).getTime();
  const [plan, history] = await Promise.all([loadWeekPlan(userId), loadHistory(userId)]);
  const doneDays = [...new Set(history.filter((w) => Date.parse(w.finishedAt) >= sunday).map((w) => new Date(w.finishedAt).getDay()))];
  const today = now.getDay();
  const bal = weekBalance(plan.days.length, doneDays, today, doneDays.includes(today));
  if (!bal.short || plan.days.length <= 1) done('/today');
  // Drop the earliest planned day that was not trained (a missed one), else the last one.
  const missed = plan.days.find((d) => d < today && !doneDays.includes(d));
  const drop = missed ?? plan.days[plan.days.length - 1];
  await setThisWeek(userId, plan.days.filter((d) => d !== drop));
  done('/today');
}
