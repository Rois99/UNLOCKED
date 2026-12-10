'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { parseLook, type AvatarLook } from '@/lib/avatar';

/** Saves the figure; anything outside the allowed options falls back to the default. */
export async function saveAvatar(look: AvatarLook) {
  const userId = await requireUserId();
  await supabaseAdmin.from('profiles').update({ avatar: parseLook(look) }).eq('id', userId);
  revalidatePath('/progress');
  redirect('/progress');
}
