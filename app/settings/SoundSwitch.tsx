'use client';

import { useSyncExternalStore } from 'react';
import { setSoundOn, soundOn, sounds, unlockAudio } from '@/lib/sound';

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); };

/** Sound on/off, kept on this device. */
export default function SoundSwitch({ labels }: { labels: { on: string; off: string } }) {
  const on = useSyncExternalStore(subscribe, soundOn, () => true);
  const choose = (next: boolean) => {
    setSoundOn(next);
    listeners.forEach((fn) => fn());
    if (next) { unlockAudio(); sounds.set(); }
  };
  const btn = (active: boolean) => `h-11 flex-1 rounded-xl border text-sm ${active ? 'border-paper bg-paper font-extrabold text-ink' : 'border-line-2 text-soft hover:border-line-3'}`;
  return (
    <div className="mt-3 flex gap-2" role="group">
      <button type="button" aria-pressed={on} onClick={() => choose(true)} className={btn(on)}>{labels.on}</button>
      <button type="button" aria-pressed={!on} onClick={() => choose(false)} className={btn(!on)}>{labels.off}</button>
    </div>
  );
}
