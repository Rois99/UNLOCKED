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
 * Where an exercise is done. Roi: at each place the bar, the dip bars and the
 * weights may or may not be near each other, and only the user knows. So each
 * place keeps yes/no answers (training_locations.spots), asked one at a time
 * when they matter, and editable in the place settings:
 *  - bar_dips:     is the pull-up bar near the dip bars?
 *  - bar_weights:  is the pull-up bar near the weights and bench?
 *  - dips_weights: are the dip bars near the weights and bench?
 * Near things form one area; a pair stays inside an area. Floor and
 * bodyweight work (push-ups, squats, core) and bands go anywhere.
 * Before an answer nothing is assumed near (Roi: ask first), so only pairs
 * within one group or with floor work are made until the user answers.
 */
export type Group = 'bar' | 'dips' | 'weights';
const GROUP_OF: Record<string, Group> = {
  pull_up_bar: 'bar', rings: 'bar', parallel_bars: 'dips',
  dumbbells: 'weights', kettlebell: 'weights', bench: 'weights', barbell: 'weights', gym: 'weights',
};
export const SPOT_QUESTIONS = ['bar_dips', 'bar_weights', 'dips_weights'] as const;
export type SpotQuestion = (typeof SPOT_QUESTIONS)[number];
export type Spots = Partial<Record<SpotQuestion, boolean>>;
export const isSpotQuestion = (v: unknown): v is SpotQuestion => (SPOT_QUESTIONS as readonly string[]).includes(v as string);
const ENDS: Record<SpotQuestion, [Group, Group]> = { bar_dips: ['bar', 'dips'], bar_weights: ['bar', 'weights'], dips_weights: ['dips', 'weights'] };
const DEFAULT: Record<SpotQuestion, boolean> = { bar_dips: false, bar_weights: false, dips_weights: false };

export function groupOf(equipment: string[] = []): Group | null {
  for (const e of equipment) if (GROUP_OF[e]) return GROUP_OF[e];
  return null;
}

/** The area of each group: groups answered (or assumed) near share one. */
export function areasFrom(spots: Spots = {}): Record<Group, Group> {
  const root: Record<Group, Group> = { bar: 'bar', dips: 'dips', weights: 'weights' };
  const find = (g: Group): Group => (root[g] === g ? g : find(root[g]));
  for (const q of SPOT_QUESTIONS) {
    if (!(spots[q] ?? DEFAULT[q])) continue;
    const [a, b] = ENDS[q];
    root[find(a)] = find(b);
  }
  return { bar: find('bar'), dips: find('dips'), weights: find('weights') };
}

/** Two exercises can be paired where they are: the same area, or one done anywhere. */
export const sameSpot = (a: PairItem, b: PairItem, spots: Spots = {}) => {
  const ga = groupOf(a.equipment), gb = groupOf(b.equipment);
  if (!ga || !gb) return true;
  const areas = areasFrom(spots);
  return areas[ga] === areas[gb];
};

/** How well two exercises pair: 3 push/pull, 2 upper/lower, 1 with core, 0 = do not pair. */
export function pairScore(a: PairItem, b: PairItem, spots: Spots = {}): number {
  if (a.tabata || b.tabata) return 0;
  if (!sameSpot(a, b, spots)) return 0;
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
 * Returns partner by id, both ways. spots: the place's near/far answers.
 */
export function pairExercises(items: PairItem[], spots: Spots = {}): Map<string, string> {
  const partner = new Map<string, string>();
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    if (partner.has(a.id)) continue;
    let best = -1, bestScore = 0;
    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      if (partner.has(b.id)) continue;
      const s = pairScore(a, b, spots);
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

const samePairs = (a: Map<string, string>, b: Map<string, string>) => a.size === b.size && [...a].every(([k, v]) => b.get(k) === v);

/**
 * The next near/far question worth asking for this workout: unanswered, and
 * the answer changes the pairs. One at a time; null when nothing matters.
 */
export function spotQuestion(items: PairItem[], spots: Spots = {}): SpotQuestion | null {
  for (const q of SPOT_QUESTIONS) {
    if (spots[q] !== undefined) continue;
    if (!samePairs(pairExercises(items, { ...spots, [q]: true }), pairExercises(items, { ...spots, [q]: false }))) return q;
  }
  return null;
}

/** The questions that apply to a place's equipment (both ends there). */
export function questionsFor(equipment: string[]): SpotQuestion[] {
  const groups = new Set(equipment.map((e) => GROUP_OF[e]).filter(Boolean));
  return SPOT_QUESTIONS.filter((q) => groups.has(ENDS[q][0]) && groups.has(ENDS[q][1]));
}

/** Reads a place's answers (the spots column, or the older single close answer). */
export function parseSpots(raw: unknown, legacyClose: boolean | null = null): Spots {
  const out: Spots = {};
  if (legacyClose !== null) { out.bar_weights = legacyClose; out.dips_weights = legacyClose; }
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (isSpotQuestion(k) && typeof v === 'boolean') out[k] = v;
  }
  return out;
}
