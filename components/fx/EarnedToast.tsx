'use client';

import { useEffect } from 'react';
import { sounds } from '@/lib/sound';
import { EmberCoinIcon } from '@/components/ui/icons';

/** "+20 embers" rising out of a card, with a coin sound. */
export default function EarnedToast({ amount, label, why }: { amount: number; label: string; why: string }) {
  useEffect(() => {
    const id = setTimeout(() => sounds.coin(), 650);
    return () => clearTimeout(id);
  }, []);
  return (
    <div role="status" className="pop relative flex items-center gap-3 rounded-2xl border border-gold-line bg-gold-bg px-3.5 py-3" style={{ animationDelay: '.5s' }}>
      <span className="relative">
        <EmberCoinIcon size={30} className="float" />
        <span aria-hidden className="coin-up absolute -top-2 start-1/2 text-xs font-black text-gold" style={{ animationDelay: '.8s' }}>+{amount}</span>
      </span>
      <div>
        <div className="text-[15px] font-extrabold text-gold">{label}</div>
        <div className="text-xs text-gold-soft">{why}</div>
      </div>
    </div>
  );
}
