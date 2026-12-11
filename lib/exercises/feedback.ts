import type { Dictionary } from '@/lib/i18n/dictionaries';

/** The line under the counter: how far from last time and from the record. */
export function feedback(value: number, lastBest: number | null, bestEver: number | null, s: Dictionary['flow']['set']): { text: string; tone: 'plain' | 'ember' | 'gold' } {
  if (bestEver === null && lastBest === null) return { text: s.first, tone: 'plain' };
  if (bestEver !== null && value > bestEver) return { text: s.record(value - bestEver), tone: 'gold' };
  if (lastBest !== null && value < lastBest) return { text: s.toMatch(lastBest - value), tone: 'plain' };
  if (lastBest !== null && value === lastBest) return { text: bestEver === null || bestEver <= value ? s.matched : s.toRecord(bestEver + 1 - value), tone: 'ember' };
  return { text: s.toRecord((bestEver ?? value) + 1 - value), tone: 'ember' };
}
