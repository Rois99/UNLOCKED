/**
 * Supersets (pure): two exercises done back to back, then one rest.
 *
 * Evidence: supersets cut session time by ~37% with the same volume load and
 * similar strength and growth (Zhang, Weakley et al. 2025, Sports Med,
 * meta-analysis). Pairs of opposing or unrelated muscles keep (or raise) the
 * reps; pairs of the same muscle lose volume (same review; Robbins et al.
 * 2010, agonist-antagonist paired sets). So the rule: the two exercises of a
 * pair work different muscles, opposing ones (push with pull) first.
 * Tabata blocks are never paired, and a pair stays at one station (see stationOf).
 */
import { patternOf, type Pattern } from '@/lib/training/split';

export type PairItem = { id: string; muscle: string; secondary?: string[]; tabata?: boolean; equipment?: string[] };

/**
 * Where an exercise is done. Roi: the pull-up bar and dip bars may be far
 * from the weights, and only the user knows, so the place stores the answer
 * (training_locations.stations_close; null = not asked yet).
 *  - rig: pull-up bar, dip bars, rings (usually together, e.g. a park or a power tower)
 *  - weights: dumbbells, kettlebells, bench, barbell
 *  - free: floor and bodyweight work, bands (done anywhere)
 * Unless the user said the two are close, a pair never crosses rig and weights.
 */
export type Station = 'rig' | 'weights' | 'free';
export function stationOf(equipment: string[] = []): Station {
  if (equipment.some((e) => e === 'pull_up_bar' || e === 'parallel_bars' || e === 'rings')) return 'rig';
  if (equipment.some((e) => e === 'bench' || e === 'barbell' || e === 'gym' || e === 'dumbbells' || e === 'kettlebell')) return 'weights';
  return 'free';
}
/** Two exercises can be paired where they are: the same station, one done anywhere, or the stations are close. */
export const sameSpot = (a: PairItem, b: PairItem, close = false) => {
  if (close) return true;
  const sa = stationOf(a.equipment), sb = stationOf(b.equipment);
  return sa === sb || sa === 'free' || sb === 'free';
};

/** How well two exercises pair: 3 push/pull, 2 upper/lower, 1 with core, 0 = do not pair. */
export function pairScore(a: PairItem, b: PairItem, close = false): number {
  if (a.tabata || b.tabata) return 0;
  if (!sameSpot(a, b, close)) return 0;
  if (a.muscle === b.muscle) return 0;
  // A shared working muscle (e.g. dips' triceps and a press's triceps) loses volume.
  const am = new Set([a.muscle, ...(a.secondary ?? [])]);
  if (am.has(b.muscle) || (b.secondary ?? []).includes(a.muscle)) return 0;
  const pa = patternOf(a.muscle), pb = patternOf(b.muscle);
  const set = new Set<Pattern>([pa, pb]);
  if (pa === pb) return 0;
  if (set.has('push') && set.has('pull')) return 3;
  if (set.has('core')) return 1;
  return 2;
}

/**
 * Pairs a workout's exercises in order: each one takes the best later
 * partner still free (opposing muscles first, the nearest on ties).
 * Returns partner by id, both ways. close: the user said the bar and the
 * weights are close enough to pair across them.
 */
export function pairExercises(items: PairItem[], close = false): Map<string, string> {
  const partner = new Map<string, string>();
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    if (partner.has(a.id)) continue;
    let best = -1, bestScore = 0;
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      if (partner.has(b.id)) continue;
      const s = pairScore(a, b, close);
      if (s > bestScore) { best = j; bestScore = s; }
    }
    if (best >= 0) {
      partner.set(a.id, items[best].id);
      partner.set(items[best].id, a.id);
    }
  }
  return partner;
}

/** Seconds to move from one exercise of a pair to the other. */
export const SWITCH_SECONDS = 15;

/**
 * Estimated minutes with supersets: per round of a pair, both sets plus the
 * switch, then one rest (the longer of the two). Unpaired work as usual.
 */
export function supersetMinutes(rows: { id: string; sets: number; work: number; rest: number }[], partner: Map<string, string>): number {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const seen = new Set<string>();
  let secs = 0;
  for (const r of rows) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const p = partner.get(r.id);
    const b = p ? byId.get(p) : undefined;
    // Same shape as styles.estimateMinutes: no rest after the last set, a minute to set up.
    if (!b) { secs += r.sets * r.work + Math.max(0, r.sets - 1) * r.rest + 60; continue; }
    seen.add(b.id);
    const together = Math.min(r.sets, b.sets);
    secs += together * (r.work + SWITCH_SECONDS + b.work) + Math.max(0, together - 1) * Math.max(r.rest, b.rest) + 60;
    const extra = r.sets > b.sets ? r : b;
    secs += Math.abs(r.sets - b.sets) * (extra.work + extra.rest);
  }
  return Math.max(1, Math.round(secs / 60));
}

/**
 * Which exercise of a pair goes next: the one with fewer sets logged (the
 * first on ties), while both still have sets left.
 */
export function nextOfPair(a: { id: string; done: number; left: number }, b: { id: string; done: number; left: number } | null): string {
  if (!b || b.left === 0) return a.id;
  if (a.left === 0) return b.id;
  return b.done < a.done ? b.id : a.id;
}

/** Pairing would gain from the stations being close: worth asking the user (once per place). */
export const stationQuestion = (items: PairItem[]) => pairExercises(items, true).size > pairExercises(items).size;
