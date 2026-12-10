'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { EQUIPMENT_KEYS, SESSION_MINUTES } from '@/lib/onboarding';
import type { BodyArea } from '@/types';

const AREAS: BodyArea[] = ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle', 'neck'];

function refresh() {
  for (const p of ['/settings', '/today', '/progress']) revalidatePath(p);
}

/** Weekly training days (at least one) and minutes per workout. */
export async function saveSchedule(formData: FormData) {
  const userId = await requireUserId();
  const days = [...new Set(formData.getAll('day').map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort();
  const minutes = Number(formData.get('minutes'));
  if (days.length === 0 || !SESSION_MINUTES.includes(minutes)) return;
  await supabaseAdmin.from('user_schedules').upsert({ user_id: userId, training_days: days, session_minutes: minutes });
  refresh();
}

/** Equipment at the default training place. */
export async function saveEquipment(formData: FormData) {
  const userId = await requireUserId();
  const equipment = formData.getAll('equipment').map(String).filter((e) => EQUIPMENT_KEYS.includes(e));
  const { data: loc } = await supabaseAdmin.from('training_locations').select('id').eq('user_id', userId).eq('is_default', true).maybeSingle();
  if (loc) await supabaseAdmin.from('training_locations').update({ equipment }).eq('id', loc.id);
  else await supabaseAdmin.from('training_locations').insert({ user_id: userId, name: 'Home', equipment, is_default: true });
  refresh();
}

export async function freezeArea(formData: FormData) {
  const userId = await requireUserId();
  const area = String(formData.get('area')) as BodyArea;
  if (!AREAS.includes(area)) return;
  const { data: active } = await supabaseAdmin.from('frozen_areas').select('id').eq('user_id', userId).eq('area', area).is('released_at', null).maybeSingle();
  if (!active) await supabaseAdmin.from('frozen_areas').insert({ user_id: userId, area, source: 'manual' });
  refresh();
}

export async function releaseArea(area: BodyArea) {
  const userId = await requireUserId();
  if (!AREAS.includes(area)) return;
  await supabaseAdmin.from('frozen_areas').update({ released_at: new Date().toISOString() }).eq('user_id', userId).eq('area', area).is('released_at', null);
  refresh();
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/login');
}
