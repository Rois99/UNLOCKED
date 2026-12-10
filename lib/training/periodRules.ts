/**
 * Training periods and pauses (decisions doc, "חבר אימון ורצף משותף"). Pure, unit-tested.
 *
 *  - A period is N training weeks at the user's weekly plan. A week is
 *    "saved" when its workouts reach the plan.
 *  - A pause pushes the end back instead of skipping: a week with a pause
 *    day is frozen. It neither counts nor breaks anything.
 *  - Pauses add up to at most 15% of the period's days.
 *
 * Weeks run Sunday to Saturday in server-local time, like the rest of the app.
 */
import { weekStart } from '@/lib/progress';

export const PAUSE_SHARE = 0.15;
export const PERIOD_WEEKS = [4, 6, 8, 12] as const;
const DAY = 86_400_000;
const WEEK = 7 * DAY;

export type Pause = { startsOn: string; endsOn: string };   // YYYY-MM-DD, inclusive
export type PeriodInput = { startedOn: string; weeks: number; daysPerWeek: number; bonusPauseDays?: number };

/** e.g. 8 weeks = 56 days → up to 8 pause days. */
export function maxPauseDays(weeks: number): number {
  return Math.floor(weeks * 7 * PAUSE_SHARE);
}

/** Local noon of a YYYY-MM-DD date (noon keeps daylight-saving shifts out of day math). */
export function dayOf(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function isoOf(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function addDays(iso: string, n: number): string {
  const d = dayOf(iso);
  d.setDate(d.getDate() + n);
  return isoOf(d);
}

export function pauseLength(p: Pause): number {
  return Math.round((dayOf(p.endsOn).getTime() - dayOf(p.startsOn).getTime()) / DAY) + 1;
}

export function totalPauseDays(pauses: Pause[]): number {
  return pauses.reduce((n, p) => n + pauseLength(p), 0);
}

export function isPausedOn(pauses: Pause[], iso: string): boolean {
  return pauses.some((p) => p.startsOn <= iso && iso <= p.endsOn);
}

/** The pause covering a date, if any. */
export function pauseOn(pauses: Pause[], iso: string): Pause | null {
  return pauses.find((p) => p.startsOn <= iso && iso <= p.endsOn) ?? null;
}

/** Whole weeks from week `a` to week `b` (both any day inside the week). */
function weeksBetween(a: Date, b: Date): number {
  return Math.round((weekStart(b).getTime() - weekStart(a).getTime()) / WEEK);
}

/** Week offsets back from now (0 = this week, 1 = last week …) that hold a pause day. */
export function pausedWeekOffsets(pauses: Pause[], now = new Date()): Set<number> {
  const out = new Set<number>();
  for (const p of pauses) {
    for (let d = dayOf(p.startsOn); d <= dayOf(p.endsOn); d = new Date(d.getTime() + DAY)) {
      const k = weeksBetween(d, now);
      if (k >= 0) out.add(k);
    }
  }
  return out;
}

export type PeriodState = {
  week:          number;    // current training week, 1-based (capped at weeks)
  weeks:         number;
  saved:         number;    // weeks that reached the plan
  pausedWeeks:   number;    // weeks frozen by a pause so far
  pauseDaysUsed: number;
  pauseDaysLeft: number;
  finished:      boolean;   // every training week has closed
  endsOn:        string;    // last day, pauses included (planned pauses too)
  pausedNow:     boolean;
};

/**
 * Where a period stands. `perWeek[k]` = workouts finished k weeks ago
 * (0 = this week). The current week counts as saved once it is met.
 */
export function periodState(period: PeriodInput, pauses: Pause[], perWeek: number[], now = new Date()): PeriodState {
  const start = dayOf(period.startedOn);
  const current = Math.max(0, weeksBetween(start, now));       // index of this week since the start week
  const pausedIdx = new Set<number>();
  for (const p of pauses) {
    for (let d = dayOf(p.startsOn); d <= dayOf(p.endsOn); d = new Date(d.getTime() + DAY)) {
      const j = weeksBetween(start, d);
      if (j >= 0) pausedIdx.add(j);
    }
  }

  let training = 0, closed = 0, saved = 0, paused = 0;
  for (let j = 0; j <= current && closed < period.weeks; j++) {
    if (pausedIdx.has(j)) { paused++; continue; }
    training++;
    const done = perWeek[current - j] ?? 0;
    if (j < current) {
      closed++;
      if (done >= period.daysPerWeek) saved++;
    } else if (done >= period.daysPerWeek) {
      saved++;
    }
  }

  // The end: walk forward until the period's training weeks are laid out.
  let j = 0, laid = 0;
  for (; laid < period.weeks; j++) if (!pausedIdx.has(j)) laid++;
  const startWeek = weekStart(start);
  const end = new Date(startWeek.getTime() + j * WEEK - DAY / 2);

  const used = totalPauseDays(pauses);
  return {
    week: Math.min(period.weeks, Math.max(1, training)),
    weeks: period.weeks,
    saved: Math.min(saved, period.weeks),
    pausedWeeks: paused,
    pauseDaysUsed: used,
    pauseDaysLeft: Math.max(0, maxPauseDays(period.weeks) + (period.bonusPauseDays ?? 0) - used),
    finished: closed >= period.weeks,
    endsOn: isoOf(end),
    pausedNow: isPausedOn(pauses, isoOf(now)),
  };
}

/** Whether a new pause fits: inside the allowance, today or later, not overlapping another. */
export function canPause(period: PeriodInput, pauses: Pause[], next: Pause, today: string): boolean {
  if (next.startsOn < today || next.endsOn < next.startsOn) return false;
  if (pauses.some((p) => p.startsOn <= next.endsOn && next.startsOn <= p.endsOn)) return false;
  return totalPauseDays(pauses) + pauseLength(next) <= maxPauseDays(period.weeks) + (period.bonusPauseDays ?? 0);
}
