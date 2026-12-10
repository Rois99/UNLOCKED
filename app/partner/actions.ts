'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth';
import { cookies } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { INVITE_COOKIE, isTrainingOnly, openInvite, readInvite } from '@/lib/social/invites';

async function live(userId: string) {
  const { data } = await supabaseAdmin
    .from('partnerships').select('id, status, inviter_id, invitee_id')
    .or(`inviter_id.eq.${userId},invitee_id.eq.${userId}`).in('status', ['pending', 'active']).limit(1).maybeSingle();
  return data;
}

function done(error?: string) {
  revalidatePath('/partner');
  revalidatePath('/today');
  redirect(error ? `/partner?e=${error}` : '/partner');
}

/** Makes (or reuses) the user's invite link; the partner screen shows it with a WhatsApp button. */
export async function createInvite() {
  const userId = await requireUserId();
  if (await isTrainingOnly(userId)) done('private');
  if (await live(userId)) done('busy');
  await openInvite(userId);
  done();
}

/**
 * Accepts the invite link the user arrived with (kept in a cookie). Opening
 * the link and tapping "accept" is the approval, so the partnership starts
 * active. One live partnership per person; "training only" users can't pair.
 */
export async function acceptInvite() {
  const userId = await requireUserId();
  const jar = await cookies();
  const invite = await readInvite(jar.get(INVITE_COOKIE)?.value);
  jar.delete(INVITE_COOKIE);
  if (!invite) done('invite');
  if (invite!.inviterId === userId) done('self');
  if (await isTrainingOnly(userId) || await isTrainingOnly(invite!.inviterId)) done('private');
  if (await live(userId) || await live(invite!.inviterId)) done('busy');

  const now = new Date().toISOString();
  const { data: used } = await supabaseAdmin.from('partner_invites')
    .update({ used_by: userId, used_at: now }).eq('token', invite!.token).is('used_by', null).select('token');
  if (!used || used.length === 0) done('invite');
  const { error } = await supabaseAdmin.from('partnerships').insert({
    inviter_id: invite!.inviterId, invitee_id: userId, status: 'active', accepted_at: now,
  });
  done(error ? 'busy' : undefined);
}

export async function dismissInvite() {
  await requireUserId();
  (await cookies()).delete(INVITE_COOKIE);
  done();
}

export async function acceptPartner() {
  const userId = await requireUserId();
  const p = await live(userId);
  if (p && p.status === 'pending' && p.invitee_id === userId) {
    await supabaseAdmin.from('partnerships').update({ status: 'active', accepted_at: new Date().toISOString() }).eq('id', p.id);
  }
  done();
}

/** Declines or cancels an invite, or ends an active partnership. */
export async function endPartner() {
  const userId = await requireUserId();
  const p = await live(userId);
  if (p) await supabaseAdmin.from('partnerships').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', p.id);
  done();
}

/** A push to the partner, at most one every 12 hours. */
export async function nudgePartner() {
  const userId = await requireUserId();
  const p = await live(userId);
  if (!p || p.status !== 'active') done();
  const to = p!.inviter_id === userId ? p!.invitee_id : p!.inviter_id;
  const since = new Date(Date.now() - 12 * 3_600_000).toISOString();
  const { data: recent } = await supabaseAdmin.from('partner_nudges').select('id').eq('from_id', userId).gte('created_at', since).limit(1).maybeSingle();
  if (!recent) await supabaseAdmin.from('partner_nudges').insert({ partnership_id: p!.id, from_id: userId, to_id: to });
  done();
}
