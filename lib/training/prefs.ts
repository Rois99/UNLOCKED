/**
 * The user's training preferences: default style and general goal, today's
 * variant (kept in a cookie for the day, like today's place), and this week's
 * Tabata. Every read falls back to defaults before the styles migration ran.
 * Server-only (service role).
 */
import { cache } from 'react';
import { cookies } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { isoDate } from '@/lib/training/history';
import { weekStart } from '@/lib/progress';
import { isSplit, type Split } from '@/lib/training/split';
import { isBodyGoal, isIntensity, isStyle, parseVariantCookie, type BodyGoal, type Intensity, type Style, type Variant } from '@/lib/training/styles';

export type Prefs = {
  style: Style;
  bodyGoal: BodyGoal | null;
  /** How the week is split (auto = by the number of training days). */
  split: Split;
  /** How hard the week is (needs the intensity migration; normal before it). */
  intensity: Intensity;
  /** A row was saved (the user chose a style at least once). */
  saved: boolean;
  /** The training_prefs table exists (the styles migration has run). */
  ready: boolean;
};

export const loadPrefs = cache(async (userId: string): Promise<Prefs> => {
  const { data, error } = await supabaseAdmin.from('training_prefs').select('*').eq('user_id', userId).maybeSingle();
  if (error) return { style: 'calisthenics', bodyGoal: null, split: 'auto', intensity: 'normal', saved: false, ready: false };
  return {
    style: isStyle(data?.style) ? data.style : 'calisthenics',
    bodyGoal: isBodyGoal(data?.body_goal) ? data.body_goal : null,
    split: isSplit(data?.split) ? data.split : 'auto',
    intensity: isIntensity(data?.intensity) ? data.intensity : 'normal',
    saved: Boolean(data),
    ready: true,
  };
});

/** Finished Tabata workouts this week (Sunday on), by id. */
export const loadTabataWeek = cache(async (userId: string): Promise<{ count: number; ids: string[] }> => {
  const since = weekStart(new Date()).toISOString();
  const { data, error } = await supabaseAdmin
    .from('workouts').select('id').eq('user_id', userId).eq('kind', 'tabata')
    .in('status', ['completed', 'partial']).gte('finished_at', since);
  if (error || !data) return { count: 0, ids: [] };
  return { count: data.length, ids: data.map((w) => w.id as string) };
});

/**
 * Tabata finishers (a Tabata block at the end of a regular workout) this
 * week: with the weekly Tabata workout they make the week's HIIT count.
 */
export const loadFinisherWeek = cache(async (userId: string): Promise<number> => {
  const since = weekStart(new Date()).toISOString();
  const { data, error } = await supabaseAdmin
    .from('workouts').select('id, kind, workout_exercises!inner(role)').eq('user_id', userId)
    .eq('workout_exercises.role', 'tabata').neq('kind', 'tabata')
    .in('status', ['completed', 'partial']).gte('finished_at', since);
  return error || !data ? 0 : data.length;
});

/** Extra workouts (add-ons after the day's workout) this week, by id: they do not use a training day. */
export const loadExtraWeek = cache(async (userId: string): Promise<string[]> => {
  const since = weekStart(new Date()).toISOString();
  const { data, error } = await supabaseAdmin
    .from('workouts').select('id').eq('user_id', userId).like('style', 'extra:%')
    .in('status', ['completed', 'partial']).gte('finished_at', since);
  return error || !data ? [] : data.map((w) => w.id as string);
});

export const VARIANT_COOKIE = 'variant';
export const SUPERSET_COOKIE = 'ss';

/** The user chose supersets for today's workout. */
export async function todaysSupersets(): Promise<boolean> {
  const jar = await cookies();
  return jar.get(SUPERSET_COOKIE)?.value === `1|${isoDate(new Date())}`;
}

/** The supersets column exists (its migration ran). */
export const supersetsReady = cache(async (): Promise<boolean> => {
  const { error } = await supabaseAdmin.from('workouts').select('supersets').limit(1);
  return !error;
});

/** The variant the user picked for today, if any. */
export async function todaysVariant(): Promise<Variant | null> {
  const jar = await cookies();
  return parseVariantCookie(jar.get(VARIANT_COOKIE)?.value, isoDate(new Date()));
}
