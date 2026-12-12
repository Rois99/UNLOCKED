'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isoDate } from '@/lib/training/history';
import { LOCATION_COOKIE, loadPlaces } from '@/lib/training/location';
import { SUPERSET_COOKIE, VARIANT_COOKIE } from '@/lib/training/prefs';
import { isVariant } from '@/lib/training/styles';
import { isSpotQuestion, parseSpots } from '@/lib/training/supersets';

/** Trains at another of the user's places for the rest of today. */
export async function pickPlace(formData: FormData) {
  const userId = await requireUserId();
  const id = String(formData.get('place') ?? '');
  const places = await loadPlaces(userId);
  const place = places.find((p) => p.id === id);
  const jar = await cookies();
  if (!place || place.isDefault) jar.delete(LOCATION_COOKIE);
  else jar.set(LOCATION_COOKIE, `${place.id}|${isoDate(new Date())}`, { httpOnly: true, sameSite: 'lax', maxAge: 86_400, path: '/' });
  revalidatePath('/today');
  revalidatePath('/today/plan');
}

/** Picks one of the workouts the app built for today (a style, or Tabata), for the rest of today. */
export async function pickVariant(formData: FormData) {
  await requireUserId();
  const v = String(formData.get('variant') ?? '');
  if (!isVariant(v)) return;
  const jar = await cookies();
  jar.set(VARIANT_COOKIE, `${v}|${isoDate(new Date())}`, { httpOnly: true, sameSite: 'lax', maxAge: 86_400, path: '/' });
  revalidatePath('/today');
  revalidatePath('/today/plan');
}

/** Today's workout as supersets, or as usual. */
export async function pickSupersets(formData: FormData) {
  await requireUserId();
  const jar = await cookies();
  if (formData.get('ss') === '1') jar.set(SUPERSET_COOKIE, `1|${isoDate(new Date())}`, { httpOnly: true, sameSite: 'lax', maxAge: 86_400, path: '/' });
  else jar.delete(SUPERSET_COOKIE);
  revalidatePath('/today/plan');
}

/**
 * One near/far answer for a place (supersets), merged into its spots.
 * Needs the place-spots migration.
 */
export async function saveSpot(formData: FormData) {
  const userId = await requireUserId();
  const placeId = String(formData.get('place') ?? '');
  const q = String(formData.get('q') ?? '');
  if (!placeId || !isSpotQuestion(q)) return;
  const { data: place } = await supabaseAdmin.from('training_locations').select('*').eq('id', placeId).eq('user_id', userId).maybeSingle();
  if (!place) return;
  const spots = { ...parseSpots(place.spots), [q]: formData.get('near') === '1' };
  await supabaseAdmin.from('training_locations').update({ spots }).eq('id', placeId).eq('user_id', userId);
  revalidatePath('/today/plan');
  revalidatePath('/settings');
}

/** Body weight for the weight estimates (profiles.weight_kg). */
export async function saveBodyWeight(formData: FormData) {
  const userId = await requireUserId();
  const kg = Number(String(formData.get('kg') ?? '').replace(',', '.'));
  if (!Number.isFinite(kg) || kg < 30 || kg > 250) return;
  await supabaseAdmin.from('profiles').update({ weight_kg: Math.round(kg * 10) / 10 }).eq('id', userId);
  revalidatePath('/today');
  revalidatePath('/today/plan');
}
