'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { createSupabaseServerClient } from '@/lib/supabase-server';
import { EQUIPMENT_KEYS, SESSION_MINUTES } from '@/lib/onboarding';
import { DUMBBELL_SIZES, KETTLEBELL_SIZES } from '@/lib/training/loads';
import { SPOT_QUESTIONS, parseSpots, type Spots } from '@/lib/training/supersets';
import type { BodyArea, Visibility } from '@/types';

const AREAS: BodyArea[] = ['shoulder', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle', 'neck'];

function refresh() {
  for (const p of ['/settings', '/today', '/progress', '/profile']) revalidatePath(p);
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

const MAX_PLACES = 5;

function placeFields(formData: FormData) {
  const name = String(formData.get('name') ?? '').trim().slice(0, 40);
  const equipment = [...new Set(formData.getAll('equipment').map(String))].filter((e) => EQUIPMENT_KEYS.includes(e));
  return { name, equipment };
}

/** The dumbbells and kettlebells ticked for a place (kg each), only known sizes. */
function weightFields(formData: FormData) {
  const pick = (key: string, sizes: number[]) =>
    [...new Set(formData.getAll(key).map(Number))].filter((w) => sizes.includes(w)).sort((a, b) => a - b);
  return { dumbbell_kg: pick('dkg', DUMBBELL_SIZES), kettlebell_kg: pick('kkg', KETTLEBELL_SIZES) };
}

/** Saved apart from the rest: the columns exist only after the owned-weights migration. */
async function saveWeights(userId: string, placeId: string, formData: FormData) {
  if (formData.get('weights') !== '1') return;
  await supabaseAdmin.from('training_locations').update(weightFields(formData)).eq('id', placeId).eq('user_id', userId);
}

/** Adds a training place (at most five). The first place becomes the default. */
export async function addPlace(formData: FormData) {
  const userId = await requireUserId();
  const { name, equipment } = placeFields(formData);
  if (!name) return;
  const { count } = await supabaseAdmin.from('training_locations').select('id', { count: 'exact', head: true }).eq('user_id', userId);
  if ((count ?? 0) >= MAX_PLACES) return;
  await supabaseAdmin.from('training_locations').insert({ user_id: userId, name, equipment, is_default: (count ?? 0) === 0 });
  refresh();
}

/** Renames a place and sets its equipment. */
export async function savePlace(placeId: string, formData: FormData) {
  const userId = await requireUserId();
  const { name, equipment } = placeFields(formData);
  if (!name) return;
  await supabaseAdmin.from('training_locations').update({ name, equipment }).eq('id', placeId).eq('user_id', userId);
  await saveWeights(userId, placeId, formData);
  // What is near what, for supersets (after the place-spots migration).
  const answered = SPOT_QUESTIONS.filter((q) => formData.get(`spot_${q}`) === '1' || formData.get(`spot_${q}`) === '0');
  if (answered.length > 0) {
    const { data: place } = await supabaseAdmin.from('training_locations').select('*').eq('id', placeId).eq('user_id', userId).maybeSingle();
    const spots: Spots = { ...parseSpots(place?.spots) };
    for (const q of answered) spots[q] = formData.get(`spot_${q}`) === '1';
    await supabaseAdmin.from('training_locations').update({ spots }).eq('id', placeId).eq('user_id', userId);
  }
  refresh();
}

/** Makes a place the default one (the partial unique index allows one default per user). */
export async function makeDefaultPlace(placeId: string) {
  const userId = await requireUserId();
  const { data: place } = await supabaseAdmin.from('training_locations').select('id').eq('id', placeId).eq('user_id', userId).maybeSingle();
  if (!place) return;
  await supabaseAdmin.from('training_locations').update({ is_default: false }).eq('user_id', userId).eq('is_default', true);
  await supabaseAdmin.from('training_locations').update({ is_default: true }).eq('id', placeId);
  refresh();
}

/** Deletes a place other than the default one; past workouts keep their data. */
export async function deletePlace(placeId: string) {
  const userId = await requireUserId();
  await supabaseAdmin.from('training_locations').delete().eq('id', placeId).eq('user_id', userId).eq('is_default', false);
  refresh();
}

const VISIBILITY: Visibility[] = ['everyone', 'friends', 'only_me'];
const vis = (v: FormDataEntryValue | null, fallback: Visibility): Visibility =>
  VISIBILITY.includes(v as Visibility) ? (v as Visibility) : fallback;

/** Who sees what. Private by default; "training only" hides everything. */
export async function savePrivacy(formData: FormData) {
  const userId = await requireUserId();
  await supabaseAdmin.from('privacy_settings').upsert({
    user_id:                 userId,
    training_only:           formData.get('training_only') === 'on',
    trophies_visibility:     vis(formData.get('trophies'), 'everyone'),
    measurements_visibility: vis(formData.get('measurements'), 'only_me'),
    videos_visibility:       vis(formData.get('videos'), 'only_me'),
    show_live_to_friends:    formData.get('live') === 'on',
  });
  refresh();
}

/** The optional consent to use anonymised training data to improve the system; can be turned off any time. */
export async function setImprovementConsent(on: boolean) {
  const userId = await requireUserId();
  const now = new Date().toISOString();
  await supabaseAdmin.from('consents').upsert(
    on ? { user_id: userId, improvement_consent_at: now, improvement_consent_revoked_at: null }
       : { user_id: userId, improvement_consent_revoked_at: now },
  );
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
