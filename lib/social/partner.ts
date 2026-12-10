/**
 * Training partners: two people on their own plans with a shared weekly
 * streak. The partner only ever sees workout counts per week, never numbers.
 * Server-only (service role); callers verify the user first.
 */
import { cache } from 'react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { loadHistory, loadWeekPlan } from '@/lib/training/history';
import { sharedStreak, workoutsPerWeek } from '@/lib/social/streak';

export { sharedStreak, workoutsPerWeek };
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
