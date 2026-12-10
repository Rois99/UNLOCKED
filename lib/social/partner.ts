/**
 * Training partners: two people on their own plans with a shared weekly
 * streak. The partner only ever sees workout counts per week, never numbers.
 * Server-only (service role); callers verify the user first.
 */
import { cache } from 'react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { weekStart } from '@/lib/progress';
import { loadHistory, loadWeekPlan, type HistoryWorkout } from '@/lib/training/history';
import { parseLook, type AvatarLook } from '@/lib/avatar';

export type Partnership = {
  id: string; status: 'pending' | 'active'; iInvited: boolean;
  other: { id: string; username: string; look: AvatarLook };
};

export const loadPartnership = cache(async (userId: string): Promise<Partnership | null> => {
  const { data } = await supabaseAdmin
    .from('partnerships')
    .select('id, status, inviter_id, invitee_id')
    .or(`inviter_id.eq.${userId},invitee_id.eq.${userId}`)
    .in('status', ['pending', 'active'])
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  const otherId = data.inviter_id === userId ? data.invitee_id : data.inviter_id;
  const { data: other } = await supabaseAdmin.from('profiles').select('id, username, avatar').eq('id', otherId).maybeSingle();
  if (!other) return null;
  return {
    id: data.id, status: data.status, iInvited: data.inviter_id === userId,
    other: { id: other.id, username: other.username, look: parseLook(other.avatar) },
  };
});

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Workouts finished per week, index 0 = this week, 1 = last week, … */
export function workoutsPerWeek(history: HistoryWorkout[], weeks: number, now = new Date()): number[] {
  const start = weekStart(now).getTime();
  const counts = new Array(weeks).fill(0);
  for (const w of history) {
    const t = Date.parse(w.finishedAt);
    const k = t >= start ? 0 : Math.floor((start - t) / WEEK) + 1;
    if (k < weeks) counts[k]++;
  }
  return counts;
}

/**
 * Consecutive weeks (ending now) in which both reached their plan. The
 * current week counts once both reach it and never breaks the streak while
 * it is still open.
 */
export function sharedStreak(mine: number[], theirs: number[], myPlan: number, theirPlan: number): number {
  if (myPlan === 0 || theirPlan === 0) return 0;
  const met = (k: number) => (mine[k] ?? 0) >= myPlan && (theirs[k] ?? 0) >= theirPlan;
  let streak = met(0) ? 1 : 0;
  for (let k = 1; k < mine.length && met(k); k++) streak++;
  return streak;
}

export type DuoWeek = {
  me:    { done: number; planned: number };
  them:  { done: number; planned: number };
  streak: number;
};

export async function duoWeek(userId: string, otherId: string): Promise<DuoWeek> {
  const [myHist, theirHist, myPlan, theirPlan] = await Promise.all([
    loadHistory(userId), loadHistory(otherId), loadWeekPlan(userId), loadWeekPlan(otherId),
  ]);
  const mine = workoutsPerWeek(myHist, 60), theirs = workoutsPerWeek(theirHist, 60);
  return {
    me:   { done: mine[0],   planned: myPlan.days.length },
    them: { done: theirs[0], planned: theirPlan.days.length },
    streak: sharedStreak(mine, theirs, myPlan.days.length, theirPlan.days.length),
  };
}

/** The newest unseen push from the partner, if any. */
export async function unseenNudge(userId: string) {
  const { data } = await supabaseAdmin
    .from('partner_nudges').select('id, from_id, created_at').eq('to_id', userId).is('seen_at', null)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  return data;
}
