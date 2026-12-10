/**
 * Partner invite links. There is no user search: a partnership starts only
 * from a link the inviter shares (WhatsApp). Each link works once, for 14
 * days. Server-only (service role); callers verify the user first.
 */
import { randomBytes } from 'node:crypto';
import { headers } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const INVITE_COOKIE = 'invite';
export const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;

/** The inviter's open link, or a new one. */
export async function openInvite(userId: string): Promise<string> {
  const { data } = await supabaseAdmin
    .from('partner_invites').select('token').eq('inviter_id', userId).is('used_by', null)
    .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (data) return data.token;
  const token = randomBytes(18).toString('base64url');
  await supabaseAdmin.from('partner_invites').insert({ token, inviter_id: userId });
  return token;
}

/** The current open link without creating one. */
export async function existingInvite(userId: string): Promise<string | null> {
  const { data } = await supabaseAdmin
    .from('partner_invites').select('token').eq('inviter_id', userId).is('used_by', null)
    .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false }).limit(1).maybeSingle();
  return data?.token ?? null;
}

/** A usable invite with the inviter's name, or null. */
export async function readInvite(token: string | undefined) {
  if (!token || !TOKEN_RE.test(token)) return null;
  const { data } = await supabaseAdmin
    .from('partner_invites').select('token, inviter_id, expires_at, used_by, profiles!partner_invites_inviter_id_fkey(username)')
    .eq('token', token).maybeSingle();
  if (!data || data.used_by || Date.parse(data.expires_at) < Date.now()) return null;
  const inviter = data.profiles as unknown as { username: string } | null;
  return { token: data.token as string, inviterId: data.inviter_id as string, inviterName: inviter?.username ?? '' };
}

/** Absolute URL of the app for links shared outside it. */
export async function siteOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

/** Whether someone chose "training only" (nobody sees them, nobody can pair with them). */
export async function isTrainingOnly(userId: string): Promise<boolean> {
  const { data } = await supabaseAdmin.from('privacy_settings').select('training_only').eq('user_id', userId).maybeSingle();
  return data?.training_only ?? false;
}
