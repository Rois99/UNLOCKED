/**
 * Where a new goal starts: what the user last did on the track's top exercise,
 * and what to suggest now. Pure, unit-tested.
 *
 *  - Trained it in the last 3 weeks → suggest that number.
 *  - 3 to 8 weeks ago → suggest 75% of it, and say why.
 *  - More than 8 weeks ago → suggest half of it, and say why.
 */

export const FRESH_DAYS = 21;
export const STALE_DAYS = 56;
const DAY = 86_400_000;

export type Known = { value: number; at: string } | null;
export type StartPoint = { known: Known; suggest: number | null; daysAgo: number | null; reduced: boolean };

/** The best set within the 30 days up to the last time the exercise was done. */
export function lastKnown(sessions: { finishedAt: string; best: number }[]): Known {
  if (sessions.length === 0) return null;
  const last = sessions.reduce((a, b) => (Date.parse(b.finishedAt) > Date.parse(a.finishedAt) ? b : a));
  const from = Date.parse(last.finishedAt) - 30 * DAY;
  const best = Math.max(...sessions.filter((s) => Date.parse(s.finishedAt) >= from).map((s) => s.best));
  return best > 0 ? { value: best, at: last.finishedAt } : null;
}

/** Picks the newer of two known numbers (e.g. workouts vs a number given before). */
export function newer(a: Known, b: Known): Known {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(b.at) > Date.parse(a.at) ? b : a;
}

export function startPoint(known: Known, now = new Date()): StartPoint {
  if (!known) return { known: null, suggest: null, daysAgo: null, reduced: false };
  const daysAgo = Math.max(0, Math.floor((now.getTime() - Date.parse(known.at)) / DAY));
  const share = daysAgo <= FRESH_DAYS ? 1 : daysAgo <= STALE_DAYS ? 0.75 : 0.5;
  return { known, suggest: Math.max(1, Math.floor(known.value * share)), daysAgo, reduced: share < 1 };
}
