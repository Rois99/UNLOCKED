/**
 * Extra workout (pure): after the day's workout, the app looks at what the
 * week trained, today's workout, this week's Tabata and the user's goals, and
 * offers a few short add-ons. The user picks one and how hard it should be;
 * the app recommends the one or two that fit best.
 */
import { patternOf, type Pattern } from '@/lib/training/split';
import type { BodyGoal } from '@/lib/training/styles';

export const EXTRA_KINDS = ['legs', 'pull', 'push', 'core', 'tabata', 'weights'] as const;
export type ExtraKind = (typeof EXTRA_KINDS)[number];
export const isExtraKind = (v: unknown): v is ExtraKind => typeof v === 'string' && (EXTRA_KINDS as readonly string[]).includes(v);

export const LEVELS = ['easy', 'medium', 'hard'] as const;
export type Level = (typeof LEVELS)[number];
export const isLevel = (v: unknown): v is Level => typeof v === 'string' && (LEVELS as readonly string[]).includes(v);

/** How much an add-on holds per level. Tabata: blocks of 4 minutes. */
export const LEVEL_SIZE: Record<Level, { exercises: number; sets: number; tabataBlocks: number; minutes: number }> = {
  easy:   { exercises: 2, sets: 2, tabataBlocks: 1, minutes: 10 },
  medium: { exercises: 3, sets: 3, tabataBlocks: 2, minutes: 20 },
  hard:   { exercises: 4, sets: 3, tabataBlocks: 3, minutes: 30 },
};

/**
 * Weekly hard sets a pattern should get (the low end of the 10-20 sets per
 * muscle range, Schoenfeld 2017), more for patterns with a goal of the user's.
 */
export function weeklyTarget(pattern: Pattern, hasGoal: boolean, bodyGoal: BodyGoal | null): number {
  if (pattern === 'core') return bodyGoal === 'abs' ? 12 : 6;
  const base = hasGoal ? 14 : 10;
  if (pattern === 'legs' && bodyGoal === 'lose_weight') return base + 4;
  return base;
}

/** Sets per pattern from a list of done exercises (primary muscle decides). */
export function setsByPattern(done: { muscle: string; sets: number }[]): Map<Pattern, number> {
  const out = new Map<Pattern, number>();
  for (const d of done) out.set(patternOf(d.muscle), (out.get(patternOf(d.muscle)) ?? 0) + d.sets);
  return out;
}

export type ExtraOption = { kind: ExtraKind; score: number; recommended: boolean; doneThisWeek: number; target: number };

/**
 * Ranks the add-ons. A pattern scores by how far it is from its weekly
 * target; a pattern trained hard today drops (it needs rest). Tabata scores
 * high when it was not done this week (more for weight loss). Weights take
 * the least trained upper pattern, a bit lower than the focus option.
 */
export function rankExtras(o: {
  week: Map<Pattern, number>; today: Map<Pattern, number>; goalPatterns: Set<Pattern>;
  bodyGoal: BodyGoal | null; tabataThisWeek: number; weightsHere: boolean;
  /** The next regular workout's focus: kept fresh for it. */
  next?: Pattern[];
}): ExtraOption[] {
  const out: ExtraOption[] = [];
  const patternScore = (p: Pattern) => {
    const target = weeklyTarget(p, o.goalPatterns.has(p), o.bodyGoal);
    const done = o.week.get(p) ?? 0;
    let score = Math.max(0, target - done) / target;
    if ((o.today.get(p) ?? 0) >= 4) score -= 1;
    if (o.next?.includes(p)) score -= 0.5;
    return { score, done, target };
  };
  for (const p of ['legs', 'pull', 'push', 'core'] as const) {
    const s = patternScore(p);
    out.push({ kind: p, score: s.score, recommended: false, doneThisWeek: s.done, target: s.target });
  }
  const tabataScore = o.tabataThisWeek > 0 ? -0.5 : o.bodyGoal === 'lose_weight' ? 0.9 : 0.45;
  out.push({ kind: 'tabata', score: tabataScore, recommended: false, doneThisWeek: o.tabataThisWeek, target: 1 });
  if (o.weightsHere) {
    const best = Math.max(...(['pull', 'push'] as const).map((p) => patternScore(p).score));
    out.push({ kind: 'weights', score: best - 0.05 + (o.bodyGoal === 'gain_mass' ? 0.3 : 0), recommended: false, doneThisWeek: 0, target: 0 });
  }
  out.sort((a, b) => b.score - a.score);
  // One or two: the second only when it is close to the first.
  out[0].recommended = true;
  if (out[1] && out[1].score > 0 && out[0].score - out[1].score <= 0.2) out[1].recommended = true;
  return out;
}

/** Which pattern the weights add-on trains: the upper one further from its target. */
export function weightsPattern(week: Map<Pattern, number>, today: Map<Pattern, number>, goalPatterns: Set<Pattern>, next: Pattern[] = []): Pattern {
  const gap = (p: Pattern) => weeklyTarget(p, goalPatterns.has(p), null) - (week.get(p) ?? 0) - ((today.get(p) ?? 0) >= 4 ? 100 : 0) - (next.includes(p) ? 50 : 0);
  return gap('pull') >= gap('push') ? 'pull' : 'push';
}
