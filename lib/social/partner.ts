/**
 * Training partners: two people on their own plans with a shared weekly
 * streak. The partner only ever sees workout counts per week, never numbers.
 * Server-only (service role); callers verify the user first.
 */
import { cache } from 'react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { loadHistory, loadPlannedWeeks, loadWeekPlan } from '@/lib/training/history';
import { sharedStreak, workoutsPerWeek } from '@/lib/social/streak';

export { sharedStreak, workoutsPerWeek };
import { parseLook, type AvatarLook } from '@/lib/avatar';
import { loadPeriod } from '@/lib/training/period';
import { isPausedOn, isoOf } from '@/lib/training/periodRules';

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
  me:    { done: number; planned: number; paused: boolean };
  them:  { done: number; planned: number; paused: boolean; live: boolean };
  streak: number;
};

/**
 * This week for both partners and the shared streak. A week in which either
 * one paused is frozen. "Training now" shows only when the partner turned it
 * on and is not in "training only" mode.
 */
export async function duoWeek(userId: string, otherId: string): Promise<DuoWeek> {
  const [myHist, theirHist, myPlan, theirPlan, myPeriod, theirPeriod, { data: privacy }, { data: open }, myWeeks, theirWeeks] = await Promise.all([
    loadHistory(userId), loadHistory(otherId), loadWeekPlan(userId), loadWeekPlan(otherId),
    loadPeriod(userId), loadPeriod(otherId),
    supabaseAdmin.from('privacy_settings').select('training_only, show_live_to_friends').eq('user_id', otherId).maybeSingle(),
    supabaseAdmin.from('workouts').select('id').eq('user_id', otherId).eq('status', 'in_progress').limit(1).maybeSingle(),
    loadPlannedWeeks(userId), loadPlannedWeeks(otherId),
  ]);
  const mine = workoutsPerWeek(myHist, 60), theirs = workoutsPerWeek(theirHist, 60);
  const frozen = new Set([...myPeriod.frozen, ...theirPeriod.frozen]);
  const today = isoOf(new Date());
  return {
    me:   { done: mine[0],   planned: myPlan.days.length, paused: isPausedOn(myPeriod.pauses, today) },
    them: {
      done: theirs[0], planned: theirPlan.days.length, paused: isPausedOn(theirPeriod.pauses, today),
      live: !!open && !!privacy?.show_live_to_friends && !privacy.training_only,
    },
    streak: sharedStreak(mine, theirs, myWeeks, theirWeeks, frozen),
  };
}

/** The newest unseen push from the partner, if any. */
export async function unseenNudge(userId: string) {
  const { data } = await supabaseAdmin
    .from('partner_nudges').select('id, from_id, created_at').eq('to_id', userId).is('seen_at', null)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  return data;
}
