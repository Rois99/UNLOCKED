/**
 * Where the user trains today. The default place comes from settings; Today
 * can switch to another of the user's places for the rest of the day (kept in
 * a cookie, so nothing about it is stored). Server-only.
 */
import { cache } from 'react';
import { cookies } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isoDate } from '@/lib/training/history';
import { parseLocationCookie } from '@/lib/training/rules';
import { parseSpots, type Spots } from '@/lib/training/supersets';

export const LOCATION_COOKIE = 'loc';

export type Place = { id: string; name: string; equipment: string[]; isDefault: boolean; dumbbells: number[]; kettlebells: number[]; spots: Spots };

export const loadPlaces = cache(async (userId: string): Promise<Place[]> => {
  const { data } = await supabaseAdmin
    .from('training_locations').select('*')
    .eq('user_id', userId).order('is_default', { ascending: false }).order('created_at');
  return (data ?? []).map((l) => ({
    id: l.id, name: l.name, equipment: l.equipment ?? [], isDefault: l.is_default,
    // Missing before the owned-weights migration.
    dumbbells: ((l.dumbbell_kg ?? []) as (number | string)[]).map(Number),
    kettlebells: ((l.kettlebell_kg ?? []) as (number | string)[]).map(Number),
    // Near/far answers for supersets (missing before their migration = not asked).
    spots: parseSpots(l.spots, typeof l.stations_close === 'boolean' ? l.stations_close : null),
  }));
});

/** Today's place id when the user picked one today, else null (= the default place). */
export async function todaysLocation(userId: string): Promise<string | null> {
  const jar = await cookies();
  const id = parseLocationCookie(jar.get(LOCATION_COOKIE)?.value, isoDate(new Date()));
  if (!id) return null;
  const places = await loadPlaces(userId);
  return places.some((p) => p.id === id && !p.isDefault) ? id : null;
}
