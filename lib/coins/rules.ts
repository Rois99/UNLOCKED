/**
 * Embers (גחלים), the in-game currency. Pure rules, unit-tested.
 *
 *  Earning — tied to the training period, chosen up front:
 *   - every saved week of a period pays WEEK_REWARD × the length multiplier;
 *     a longer commitment pays more per week.
 *   - a period that closes with at least 75% of its weeks saved pays a
 *     completion bonus of COMPLETE_PER_WEEK × weeks × multiplier.
 *   - a one-time welcome gift, so the shop can be tried at once.
 *
 *  Spending — see SHOP.
 */

export const WELCOME = 50;
export const WEEK_REWARD = 20;
export const COMPLETE_PER_WEEK = 10;
export const COMPLETE_SHARE = 0.75;

export const MULTIPLIER: Record<number, number> = { 4: 1, 6: 1.25, 8: 1.5, 12: 2 };

export function multiplier(weeks: number): number {
  return MULTIPLIER[weeks] ?? 1;
}

export function weekReward(weeks: number): number {
  return Math.round(WEEK_REWARD * multiplier(weeks));
}

export function completionBonus(weeks: number): number {
  return Math.round(COMPLETE_PER_WEEK * weeks * multiplier(weeks));
}

/** The most a period can pay: every week saved plus the bonus. */
export function periodMax(weeks: number): number {
  return weekReward(weeks) * weeks + completionBonus(weeks);
}

export function earnsBonus(savedWeeks: number, weeks: number): boolean {
  return savedWeeks >= Math.ceil(weeks * COMPLETE_SHARE);
}

export type Award = { amount: number; reason: 'welcome' | 'week' | 'period'; ref: string };

type PeriodLike = { id: string; weeks: number; saved: number; closed: boolean };

/**
 * Every award the user is owed so far. Refs are stable, so inserting them
 * with "ignore duplicates" pays each one exactly once.
 */
export function owedAwards(periods: PeriodLike[]): Award[] {
  const out: Award[] = [{ amount: WELCOME, reason: 'welcome', ref: 'welcome' }];
  for (const p of periods) {
    const per = weekReward(p.weeks);
    for (let n = 1; n <= Math.min(p.saved, p.weeks); n++) {
      out.push({ amount: per, reason: 'week', ref: `period:${p.id}:week:${n}` });
    }
    if (p.closed && earnsBonus(p.saved, p.weeks)) {
      out.push({ amount: completionBonus(p.weeks), reason: 'period', ref: `period:${p.id}:done` });
    }
  }
  return out;
}

export type ShopItem = 'unlock' | 'pause' | 'aura';

/** What things cost. */
export const PRICES: Record<ShopItem, number> = {
  unlock: 150,   // send a video to open a skill now
  pause:  40,    // one more pause day in the current period
  aura:   120,   // a golden aura around the avatar
};

/** A pause day bought with embers: at most this many per period. */
export const MAX_BONUS_PAUSE = 3;
