/**
 * Embers: the ledger, the awards owed and spending. Server-only (service
 * role); callers verify the user first. When the coins migration has not
 * been run yet, everything reports `enabled: false` and the app hides embers.
 */
import { cache } from 'react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { loadPeriod } from '@/lib/training/period';
import { owedAwards, type Award } from './rules';

export type LedgerRow = { amount: number; reason: string; ref: string; createdAt: string };
export type Coins = {
  enabled: boolean;
  balance: number;
  /** Awards paid during this load (for the "+20" moment). */
  fresh:   Award[];
  history: LedgerRow[];
  /** Cosmetics bought (e.g. "aura"). */
  owned:   Set<string>;
};

const OFF: Coins = { enabled: false, balance: 0, fresh: [], history: [], owned: new Set() };

export const loadCoins = cache(async (userId: string): Promise<Coins> => {
  const period = await loadPeriod(userId);
  const periods = [
    ...(period.active ? [{ id: period.active.id, weeks: period.active.weeks, saved: period.active.state.saved, closed: false }] : []),
    ...period.closed.map((c) => ({ id: c.id, weeks: c.weeks, saved: c.savedWeeks, closed: true })),
  ];
  const owed = owedAwards(periods);

  // Pay what is owed and read the ledger in one round trip; rows inserted by
  // the upsert may not be in the read yet, so they are merged in below.
  const [{ data: inserted, error }, { data: rows, error: readErr }] = await Promise.all([
    supabaseAdmin
      .from('coin_ledger')
      .upsert(owed.map((a) => ({ user_id: userId, amount: a.amount, reason: a.reason, ref: a.ref })), { onConflict: 'user_id,ref', ignoreDuplicates: true })
      .select('amount, reason, ref, created_at'),
    supabaseAdmin
      .from('coin_ledger').select('amount, reason, ref, created_at')
      .eq('user_id', userId).order('created_at', { ascending: false }),
  ]);
  if (error || readErr) return OFF;

  const freshRefs = new Set((inserted ?? []).map((r) => r.ref));
  const seen = new Set((rows ?? []).map((r) => r.ref));
  const all = [...(inserted ?? []).filter((r) => !seen.has(r.ref)), ...(rows ?? [])];
  const history = all.map((r) => ({ amount: r.amount, reason: r.reason, ref: r.ref, createdAt: r.created_at }));
  return {
    enabled: true,
    balance: history.reduce((n, r) => n + r.amount, 0),
    // The welcome gift is not a "you earned it" moment.
    fresh: owed.filter((a) => freshRefs.has(a.ref) && a.reason !== 'welcome'),
    history,
    owned: new Set(history.filter((r) => r.ref.startsWith('item:')).map((r) => r.ref.slice(5))),
  };
});

/** Spends atomically. Returns the new balance, or null when there is not enough (or the ref was already paid). */
export async function spend(userId: string, amount: number, reason: string, ref: string): Promise<number | null> {
  const { data, error } = await supabaseAdmin.rpc('spend_coins', { p_user: userId, p_amount: amount, p_reason: reason, p_ref: ref });
  if (error || typeof data !== 'number' || data < 0) return null;
  return data;
}

/** Gives embers back (e.g. when an upload fails after paying). */
export async function refund(userId: string, amount: number, ref: string) {
  await supabaseAdmin.from('coin_ledger').insert({ user_id: userId, amount, reason: 'refund', ref: `refund:${ref}` });
}
