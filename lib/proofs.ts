/**
 * Proof videos: private files in the "proofs" bucket, one folder per user.
 * Server-only (service role); callers verify the user first.
 */
import { supabaseAdmin } from '@/lib/supabase-admin';

export const PROOF_BUCKET = 'proofs';
export const PROOF_MAX_BYTES = 100 * 1024 * 1024;
export const PROOF_TYPES: Record<string, string> = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };

/** The storage path for a new proof video; only ever under the user's own folder. */
export function proofPath(userId: string, skillId: string, type: string, now = Date.now()): string | null {
  const ext = PROOF_TYPES[type];
  if (!ext || !/^[a-z0-9_-]{1,64}$/i.test(skillId)) return null;
  return `${userId}/${skillId}/${now}.${ext}`;
}

export function ownsPath(userId: string, path: string): boolean {
  return path.startsWith(`${userId}/`) && !path.includes('..');
}

export type Proof = { id: string; path: string; submittedAt: string; url: string | null };

/** The newest proof video for a skill, with a playback URL valid for an hour. */
export async function latestProof(userId: string, skillId: string): Promise<Proof | null> {
  const { data } = await supabaseAdmin
    .from('submissions').select('id, video_url, submitted_at')
    .eq('user_id', userId).eq('skill_id', skillId)
    .order('submitted_at', { ascending: false }).limit(1).maybeSingle();
  if (!data || !ownsPath(userId, data.video_url)) return null;
  const { data: signed } = await supabaseAdmin.storage.from(PROOF_BUCKET).createSignedUrl(data.video_url, 3600);
  return { id: data.id, path: data.video_url, submittedAt: data.submitted_at, url: signed?.signedUrl ?? null };
}
