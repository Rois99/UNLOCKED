'use server';

import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { loadCoins, refund, spend } from '@/lib/coins/coins';
import { PRICES } from '@/lib/coins/rules';
import { PROOF_BUCKET, PROOF_MAX_BYTES, PROOF_TYPES, ownsPath, proofPath } from '@/lib/proofs';

type Started = { ok: true; path: string; token: string } | { ok: false; error: 'type' | 'size' | 'skill' | 'server' | 'poor' };

/**
 * Step 1 of an upload: checks the file and the skill, then returns a
 * short-lived signed upload URL token. The browser uploads straight to
 * storage, so the video never passes through the app server.
 */
export async function startProofUpload(skillId: string, type: string, size: number, unlock = false): Promise<Started> {
  const userId = await requireUserId();
  if (!PROOF_TYPES[type]) return { ok: false, error: 'type' };
  if (!Number.isFinite(size) || size <= 0 || size > PROOF_MAX_BYTES) return { ok: false, error: 'size' };
  if (unlock) {
    // Opening a skill with a video costs embers; check before the upload starts.
    const coins = await loadCoins(userId);
    if (!coins.enabled || coins.balance < PRICES.unlock) return { ok: false, error: 'poor' };
  }

  const { data: skill } = await supabaseAdmin.from('skills').select('id').eq('id', skillId).maybeSingle();
  const path = skill ? proofPath(userId, skillId, type) : null;
  if (!path) return { ok: false, error: 'skill' };

  const { data, error } = await supabaseAdmin.storage.from(PROOF_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { ok: false, error: 'server' };
  return { ok: true, path: data.path, token: data.token };
}

/** Step 2: once the file is in storage, records the submission (and links today's attempt, if any). */
export async function confirmProofUpload(skillId: string, path: string, unlock = false): Promise<{ ok: boolean }> {
  const userId = await requireUserId();
  if (!ownsPath(userId, path) || !path.startsWith(`${userId}/${skillId}/`)) return { ok: false };

  const folder = path.slice(0, path.lastIndexOf('/'));
  const file = path.slice(path.lastIndexOf('/') + 1);
  const { data: listed } = await supabaseAdmin.storage.from(PROOF_BUCKET).list(folder, { search: file, limit: 1 });
  if (!listed?.some((f) => f.name === file)) return { ok: false };

  const { data: goal } = await supabaseAdmin.from('user_goals').select('id').eq('user_id', userId).eq('skill_id', skillId).maybeSingle();
  const { data: attempt } = goal
    ? await supabaseAdmin.from('attempts').select('id').eq('user_goal_id', goal.id).in('status', ['passed', 'failed'])
        .order('finished_at', { ascending: false }).limit(1).maybeSingle()
    : { data: null };

  if (unlock) {
    // Pay, then open the skill. The video waits for review (status "pending").
    const ref = `unlock:${skillId}`;
    const left = await spend(userId, PRICES.unlock, 'unlock', ref);
    if (left === null) {
      await supabaseAdmin.storage.from(PROOF_BUCKET).remove([path]);
      return { ok: false };
    }
    const { error: unlockErr } = await supabaseAdmin.from('user_unlocked_skills')
      .upsert({ user_id: userId, skill_id: skillId }, { onConflict: 'user_id,skill_id', ignoreDuplicates: true });
    if (unlockErr) {
      await refund(userId, PRICES.unlock, ref);
      return { ok: false };
    }
    for (const p of ['/skills', '/profile', '/coins', '/today']) revalidatePath(p);
  }

  const { error } = await supabaseAdmin.from('submissions').insert({
    user_id: userId, skill_id: skillId, video_url: path, attempt_id: attempt?.id ?? null,
  });
  revalidatePath(`/trophy/${skillId}`);
  return { ok: !error || unlock };
}

/** Deletes a proof video and its file. */
export async function deleteProof(submissionId: string) {
  const userId = await requireUserId();
  const { data } = await supabaseAdmin.from('submissions').select('id, skill_id, video_url').eq('id', submissionId).eq('user_id', userId).maybeSingle();
  if (!data) return;
  if (ownsPath(userId, data.video_url)) await supabaseAdmin.storage.from(PROOF_BUCKET).remove([data.video_url]);
  await supabaseAdmin.from('submissions').delete().eq('id', data.id);
  revalidatePath(`/trophy/${data.skill_id}`);
}
