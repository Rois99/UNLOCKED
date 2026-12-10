'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';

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

/** Invites a user by username. One live partnership per person. */
export async function invitePartner(formData: FormData) {
  const userId = await requireUserId();
  const username = String(formData.get('username') ?? '').trim().slice(0, 40);
  if (!username) done('notFound');

  const { data: other } = await supabaseAdmin.from('profiles').select('id').ilike('username', username).limit(1).maybeSingle();
  if (!other) done('notFound');
  if (other!.id === userId) done('self');
  if (await live(userId) || await live(other!.id)) done('busy');

  const { error } = await supabaseAdmin.from('partnerships').insert({ inviter_id: userId, invitee_id: other!.id });
  done(error ? 'busy' : undefined);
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
