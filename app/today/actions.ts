'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { requireUserId } from '@/lib/auth';
import { isoDate } from '@/lib/training/history';
import { LOCATION_COOKIE, loadPlaces } from '@/lib/training/location';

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
}
