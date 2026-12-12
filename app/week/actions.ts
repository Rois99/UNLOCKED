'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isoDate, loadHistory, loadNextWeek, loadWeekPlan } from '@/lib/training/history';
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

/** Saves a merge row; without the merge_drop column (older database) it saves the rest. */
async function upsertMerge(row: Record<string, unknown>) {
  const { error } = await supabaseAdmin.from('schedule_overrides').upsert(row);
  if (error) {
    const { merge_drop: _d, merge_into: _i, ...rest } = row;
    void _d; void _i;
    await supabaseAdmin.from('schedule_overrides').upsert(rest);
  }
}

/**
 * Busy week: two workouts become one longer one. The user picks both days
 * (Roi): the first is freed, the second becomes the merged workout. This
 * week (two workouts still to do), or next week, planned ahead (week=next).
 */
export async function mergeTwo(formData?: FormData) {
  const userId = await requireUserId();
  const now = new Date();
  const asked = Number(formData?.get('drop'));
  const intoRaw = formData?.get('into');
  const into = intoRaw === null || intoRaw === undefined || intoRaw === '' ? NaN : Number(intoRaw);

  if (formData?.get('week') === 'next') {
    const next = await loadNextWeek(userId);
    if (next.mergePending || next.days.length < 2 || !next.days.includes(asked as never)) done('/week');
    const nextInto = next.days.includes(into as never) && into !== asked ? into : null;
    await upsertMerge({ user_id: userId, week_start: next.start, training_days: next.days.filter((d) => d !== asked), merge_pending: true, merge_drop: asked, merge_into: nextInto });
    done('/week');
  }

  const sunday = weekStart(now).getTime();
  const [plan, history] = await Promise.all([loadWeekPlan(userId), loadHistory(userId)]);
  if (!plan.mergeReady || plan.mergePending) done('/week');
  const doneDays = [...new Set(history.filter((w) => Date.parse(w.finishedAt) >= sunday).map((w) => new Date(w.finishedAt).getDay()))];
  const today = now.getDay();
  const bal = weekBalance(plan.days.length, doneDays, today, doneDays.includes(today));
  if (bal.owed < 2) done('/week');
  const ahead = plan.days.filter((d) => d > today && !doneDays.includes(d));
  const missed = plan.days.find((d) => d < today && !doneDays.includes(d));
  // The day the user picked to free, else the last one ahead.
  const pickable = plan.days.filter((d) => !doneDays.includes(d));
  const drop = pickable.includes(asked as never) ? asked : ahead.length > 0 ? ahead[ahead.length - 1] : missed;
  if (drop === undefined) done('/week');
  const thisInto = pickable.includes(into as never) && into !== drop ? into : null;
  await upsertMerge({ user_id: userId, week_start: isoDate(weekStart(now)), training_days: plan.days.filter((d) => d !== drop), merge_pending: true, merge_drop: drop, merge_into: thisInto });
  done('/today');
}

/**
 * Cancels a merge not used yet and puts the freed day back. Merges saved
 * before the day was remembered get the regular schedule's missing days back.
 */
export async function cancelMerge(formData?: FormData) {
  const userId = await requireUserId();
  const nextWeek = formData?.get('week') === 'next';
  const start = nextWeek ? (await loadNextWeek(userId)).start : isoDate(weekStart(new Date()));
  const [{ data: row }, { data: schedule }] = await Promise.all([
    supabaseAdmin.from('schedule_overrides').select('*').eq('user_id', userId).eq('week_start', start).maybeSingle(),
    supabaseAdmin.from('user_schedules').select('training_days').eq('user_id', userId).maybeSingle(),
  ]);
  if (!row) done('/week');
  const days = new Set((row!.training_days ?? []) as number[]);
  if (typeof row!.merge_drop === 'number') days.add(row!.merge_drop);
  else for (const d of (schedule?.training_days ?? []) as number[]) days.add(d);
  const back = { training_days: [...days].sort((a, b) => a - b), merge_pending: false };
  const r = await supabaseAdmin.from('schedule_overrides').update({ ...back, merge_drop: null, merge_into: null }).eq('user_id', userId).eq('week_start', start);
  if (r.error) await supabaseAdmin.from('schedule_overrides').update(back).eq('user_id', userId).eq('week_start', start);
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
