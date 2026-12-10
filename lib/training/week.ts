/**
 * The week strip on Today: one tile per planned training day, each done,
 * today, upcoming or missed. Pure, so it is unit-testable.
 */
import type { Weekday } from '@/types';

export type DayState = 'done' | 'today' | 'upcoming' | 'missed';
export type DayTile  = { weekday: Weekday; state: DayState };

/**
 * `doneWeekdays`: weekdays this week with a finished workout (repeats allowed).
 * A workout on an unplanned day fills the earliest missed tile, so moving a
 * workout to another day still counts.
 */
export function weekTiles(planned: Weekday[], doneWeekdays: Weekday[], today: Weekday): DayTile[] {
  const tiles: DayTile[] = planned.map((d) => ({
    weekday: d,
    state: doneWeekdays.includes(d) ? 'done' : d === today ? 'today' : d < today ? 'missed' : 'upcoming',
  }));
  const extra = doneWeekdays.filter((d) => !planned.includes(d)).length;
  let left = extra;
  for (const t of tiles) {
    if (left === 0) break;
    if (t.state === 'missed') { t.state = 'done'; left--; }
  }
  for (const t of tiles) {
    if (left === 0) break;
    if (t.state === 'today' || t.state === 'upcoming') { t.state = 'done'; left--; }
  }
  return tiles;
}
