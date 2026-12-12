/**
 * Pure planning rules from the training framework (content/UNLOCKED_training_framework.xlsx).
 * No database access, so every rule here is unit-tested.
 *
 *  - "תדירות יעדים": how many workouts a week each goal gets, by priority.
 *  - "כללי עומס": rest before an attempt day, minimum gap between attempts.
 *  - "התאמה לפי משוב": one set less after two hard sessions in a row.
 */

/** pr_attempt_rest_days: days without work on the attempt's muscles before it. */
export const ATTEMPT_REST_DAYS = 3;
/** pr_attempt_min_gap: days between two attempts at the same exercise. */
export const ATTEMPT_MIN_GAP_DAYS = 14;
/** Days without a finished workout after which the plan eases back in. */
export const LONG_BREAK_DAYS = 21;

/**
 * Workouts per week for the goal in each priority slot (index 0 = primary).
 * 2–4 days come straight from the sheet; the other rows extend it the same
 * way (the primary goal in every workout, the rest spread out).
 */
const FREQUENCY: Record<number, [number, number, number, number]> = {
  1: [1, 1, 1, 1],   // one workout a week: every goal gets it
  2: [2, 1, 1, 1],
  3: [3, 2, 2, 1],
  4: [4, 3, 2, 2],
  5: [5, 3, 3, 2],
  6: [6, 4, 3, 3],
  7: [7, 4, 4, 3],
};

export function goalFrequency(daysPerWeek: number, priority: number): number {
  const days = Math.min(7, Math.max(1, Math.round(daysPerWeek)));
  return FREQUENCY[days][Math.min(4, Math.max(1, priority)) - 1];
}

export type GoalSlot = { key: string; priority: number };

/**
 * Which goals today's workout trains.
 *
 * `doneThisWeek`: how many of this week's finished workouts already trained
 * each goal. `remaining`: workouts left in the week's plan, today included.
 *
 * Each goal still owes (frequency − done) workouts. Those are laid out over
 * the remaining workouts, primary goal first, each one going to the least
 * loaded workouts so no day is overloaded; today is the first of them. An
 * extra workout beyond the plan trains every goal.
 */
export function goalsForToday(
  goals: GoalSlot[], daysPerWeek: number, doneThisWeek: Map<string, number>, remaining: number,
): string[] {
  const sorted = [...goals].sort((a, b) => a.priority - b.priority);
  if (remaining <= 0 || daysPerWeek <= 0) return sorted.map((g) => g.key);

  const load = new Array<number>(remaining).fill(0);
  const today: string[] = [];
  for (const g of sorted) {
    const owed = Math.min(remaining, Math.max(0, goalFrequency(daysPerWeek, g.priority) - (doneThisWeek.get(g.key) ?? 0)));
    // The `owed` least loaded workouts, earliest first on ties.
    const slots = load.map((l, i) => [l, i] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, owed).map(([, i]) => i);
    for (const i of slots) load[i]++;
    if (slots.includes(0)) today.push(g.key);
  }
  // Never an empty workout: fall back to the primary goal.
  return today.length > 0 ? today : sorted.slice(0, 1).map((g) => g.key);
}

/** Sets for the next session: one less after two hard sessions in a row (never below one). */
export function plannedSets(stageSets: number, hardInARow: number): number {
  return hardInARow >= 2 ? Math.max(1, stageSets - 1) : stageSets;
}

/** Share of the opening-check number trained per set in the first workout (15 pull-ups → 3 × 10). */
export const BASELINE_SHARE = 0.65;

/**
 * Planned value per set (pure).
 *  - From the last performance (+1 when it felt easy); with none yet, from the
 *    opening-check number (BASELINE_SHARE of it); with neither, the stage minimum.
 *  - Never below the stage minimum. Capped at the stage maximum, except on the
 *    last stage of a track: there is nothing to move up to, so the stage
 *    maximum must not hold back someone who already does more.
 */
export function plannedValue(o: {
  last: number | null; feltEasy: boolean; baseline: number | null;
  stage: { target_min: number; target_max: number }; isTop: boolean;
}): number {
  let value = o.last ?? (o.baseline && o.baseline > 0 ? Math.max(1, Math.round(o.baseline * BASELINE_SHARE)) : o.stage.target_min);
  if (o.last !== null && o.feltEasy) value += 1;
  value = Math.max(value, o.stage.target_min);
  return o.isTop ? Math.min(value, 999) : Math.min(value, o.stage.target_max);
}

/** Accessory exercises per workout by session length (the framework's "עזר" section). */
export const ACCESSORIES_BY_MINUTES: Record<number, number> = { 30: 1, 45: 2, 60: 3 };
export function accessoryBudget(minutes: number | null | undefined): number {
  return ACCESSORIES_BY_MINUTES[minutes ?? 45] ?? 2;
}

/**
 * Most sets one primary muscle gets in a session (framework "כללי עומס").
 * Matches the research: past ~11 sets per muscle per session more sets add
 * little growth (Remmert, Pelland et al. 2025, per-session volume meta-regression).
 */
export const MAX_SETS_PER_MUSCLE = 10;

export type AccessoryOption = {
  key: string; goal: string; muscle: string; sets: number;
  /** When it was last done (ms), or null if never: the oldest goes first, so they rotate. */
  lastDoneAt: number | null; sortOrder: number;
};

/**
 * Which accessories today (pure). Goals take turns, each taking its least
 * recently done option, until the budget is used. The goal whose accessories
 * were done longest ago goes first (priority order on ties), so when the
 * budget is smaller than today's goals, they rotate between workouts. An
 * option is skipped when its primary muscle would pass MAX_SETS_PER_MUSCLE.
 */
export function pickAccessories(
  goalsByPriority: string[], options: AccessoryOption[], budget: number, setsByMuscle: Map<string, number>,
): AccessoryOption[] {
  const load = new Map(setsByMuscle);
  // Never done counts as -1 (before any real time). -Infinity would make the sort compare NaN.
  const at = (o: AccessoryOption) => o.lastDoneAt ?? -1;
  const lastOfGoal = (g: string) => Math.max(-1, ...options.filter((o) => o.goal === g).map(at));
  const goals = [...goalsByPriority].sort((a, b) => lastOfGoal(a) - lastOfGoal(b));
  const byGoal = new Map(goals.map((g) => [g, options
    .filter((o) => o.goal === g)
    .sort((a, b) => at(a) - at(b) || a.sortOrder - b.sortOrder)]));
  const picked: AccessoryOption[] = [];
  let progress = true;
  while (picked.length < budget && progress) {
    progress = false;
    for (const g of goals) {
      if (picked.length >= budget) break;
      const list = byGoal.get(g)!;
      const i = list.findIndex((o) => !picked.some((p) => p.key === o.key) && (load.get(o.muscle) ?? 0) + o.sets <= MAX_SETS_PER_MUSCLE);
      if (i < 0) continue;
      const [o] = list.splice(i, 1);
      picked.push(o);
      load.set(o.muscle, (load.get(o.muscle) ?? 0) + o.sets);
      progress = true;
    }
  }
  return picked;
}

/**
 * Planned value per set for an accessory (pure): from its last session like a
 * main exercise; the first time, a share of today's main exercise for the same
 * goal (scale), so a strong user does not start a variation at the bottom.
 */
export function accessoryValue(o: {
  last: number | null; feltEasy: boolean; mainPlanned: number | null; scale: number | null;
  range: { target_min: number; target_max: number };
}): number {
  if (o.last !== null) return plannedValue({ last: o.last, feltEasy: o.feltEasy, baseline: null, stage: o.range, isTop: false });
  const v = o.scale && o.mainPlanned ? Math.round(o.mainPlanned * o.scale) : o.range.target_min;
  return Math.min(Math.max(v, o.range.target_min), o.range.target_max);
}

/** The short version of a workout: one set less per exercise and at most two exercises. */
export const SHORT_MAX_EXERCISES = 2;
export function shortSets(sets: number): number {
  return Math.max(1, sets - 1);
}

/**
 * Muscles to rest today because an attempt day is coming: the attempt
 * exercise's primary and secondary muscles, from ATTEMPT_REST_DAYS before
 * the attempt up to the day itself.
 */
export function restedMuscles(
  attempts: { daysAway: number; primary: string; secondary: string[] }[],
): Set<string> {
  const rest = new Set<string>();
  for (const a of attempts) {
    if (a.daysAway < 0 || a.daysAway > ATTEMPT_REST_DAYS) continue;
    rest.add(a.primary);
    for (const m of a.secondary) rest.add(m);
  }
  return rest;
}

/** Earliest date an exercise can be attempted again, given its last finished attempt. */
export function nextAttemptAllowed(lastAttemptDate: string | null): string | null {
  if (!lastAttemptDate) return null;
  const [y, m, d] = lastAttemptDate.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + ATTEMPT_MIN_GAP_DAYS));
  return next.toISOString().slice(0, 10);
}

/** Whole days since the last finished workout (null when there is none). */
export function daysSince(lastFinishedAt: string | null, now = new Date()): number | null {
  if (!lastFinishedAt) return null;
  return Math.floor((now.getTime() - Date.parse(lastFinishedAt)) / 86_400_000);
}

/** The stage rule on its own (pure): two sessions at the top → up, two below the bottom → down. */
export function nextStage(
  current: number, values: number[], prev: number[] | null,
  stage: { target_min: number; target_max: number }, hasNext: boolean,
): number {
  const allMax = (v: number[]) => v.length > 0 && v.every((x) => x >= stage.target_max);
  const below  = (v: number[]) => v.some((x) => x < stage.target_min);
  if (allMax(values) && prev && allMax(prev) && hasNext) return current + 1;
  if (below(values) && prev && below(prev) && current > 1) return current - 1;
  return current;
}

/** Today's-place cookie value: "<location id>|<YYYY-MM-DD>"; only valid on that day. */
export function parseLocationCookie(value: string | undefined, today: string): string | null {
  if (!value) return null;
  const [id, day] = value.split('|');
  return id && day === today ? id : null;
}

/**
 * The optional "help improve the system" consent is asked again after the
 * 5th workout, then every 10 workouts, at most 3 times, and never once given
 * (screen spec, onboarding consents).
 */
export const MAX_IMPROVEMENT_ASKS = 3;
export function shouldAskImprovement(finishedWorkouts: number, asks: number, consented: boolean): boolean {
  return !consented && asks < MAX_IMPROVEMENT_ASKS && finishedWorkouts >= 5 + 10 * asks;
}

// ── My week: moving a workout, back-to-back days, waiving ──────────────────

type Day = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Whether two planned days follow each other (the 48h rest rule for the same muscles). */
export function hasBackToBack(days: number[]): boolean {
  const s = [...new Set(days)].sort((a, b) => a - b);
  return s.some((d, i) => i > 0 && d - s[i - 1] === 1);
}

/**
 * `count` days out of `candidates` (ascending), spread as evenly as possible
 * so the same muscles get rest in between. Keeps every candidate when there
 * are not more of them than needed.
 */
export function spreadDays(count: number, candidates: number[]): Day[] {
  const c = [...new Set(candidates)].sort((a, b) => a - b) as Day[];
  if (count >= c.length) return c;
  if (count <= 0) return [];
  if (count === 1) return [c[0]];
  const step = (c.length - 1) / (count - 1);
  return Array.from({ length: count }, (_, i) => c[Math.round(i * step)]);
}

/**
 * This week's plan when today's workout moves to another day: today is
 * dropped and `to` added. Past days stay as they were.
 */
export function moveDay(planned: number[], today: number, to: number): Day[] {
  return [...new Set([...planned.filter((d) => d !== today), to])].sort((a, b) => a - b) as Day[];
}

/**
 * A suggested arrangement for the rest of the week: the days already done,
 * plus the workouts still owed spread over today … Saturday.
 */
export function suggestWeek(doneDays: number[], owed: number, today: number): Day[] {
  const left = Array.from({ length: 7 - today }, (_, i) => today + i).filter((d) => !doneDays.includes(d));
  return [...new Set([...doneDays, ...spreadDays(owed, left)])].sort((a, b) => a - b) as Day[];
}

/** Workouts still owed this week and days left to do them (today included unless already trained). */
export function weekBalance(planned: number, doneDays: number[], today: number, doneToday: boolean) {
  const owed = Math.max(0, planned - doneDays.length);
  const daysLeft = 7 - today - (doneToday ? 1 : 0);
  return { owed, daysLeft, short: owed > daysLeft };
}
