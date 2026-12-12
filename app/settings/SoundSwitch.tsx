'use client';

import { useState, useSyncExternalStore } from 'react';
import { canOverrideSilent, setSilentOverride, setSoundOn, silentOverride, soundOn, sounds, testSound, unlockAudio } from '@/lib/sound';

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => { listeners.add(fn); return () => listeners.delete(fn); };
const notify = () => listeners.forEach((fn) => fn());

type Labels = {
  on: string; off: string; test: string; hint: string;
  silentTitle: string; silentBody: string; silentOn: string; silentOff: string;
};

/** Sound on/off and "also on silent", kept on this device, with a test button. */
export default function SoundSwitch({ labels }: { labels: Labels }) {
  const on = useSyncExternalStore(subscribe, soundOn, () => true);
  const silent = useSyncExternalStore(subscribe, silentOverride, () => false);
  const canSilent = useSyncExternalStore(subscribe, canOverrideSilent, () => false);
  const [status, setStatus] = useState('');
  const choose = (next: boolean) => {
    setSoundOn(next);
    notify();
    if (next) { unlockAudio(); sounds.go(); }
  };
  const chooseSilent = (next: boolean) => {
    setSilentOverride(next);
    notify();
    unlockAudio();
    sounds.set(3);
  };
  const btn = (active: boolean) => `h-11 flex-1 rounded-xl border text-sm ${active ? 'border-paper bg-paper font-extrabold text-ink' : 'border-line-2 text-soft hover:border-line-3'}`;
  return (
    <>
      <div className="mt-3 flex gap-2" role="group">
        <button type="button" aria-pressed={on} onClick={() => choose(true)} className={btn(on)}>{labels.on}</button>
        <button type="button" aria-pressed={!on} onClick={() => choose(false)} className={btn(!on)}>{labels.off}</button>
      </div>
      {on && (
        <>
          <button type="button" onClick={() => { void testSound().then(setStatus); }}
            className="mt-2 h-11 w-full rounded-xl border border-line-2 text-sm font-bold text-paper hover:border-line-3">
            ♪ {labels.test}
          </button>
          {status && <p className="num mt-1.5 text-center text-[11px] text-muted" dir="ltr">{status}</p>}
          <p className="mt-2 text-xs leading-normal text-muted">{labels.hint}</p>
          {canSilent && (
            <div className="mt-4">
              <div className="text-sm font-extrabold">{labels.silentTitle}</div>
              <p className="mt-0.5 text-xs leading-normal text-muted">{labels.silentBody}</p>
              <div className="mt-2 flex gap-2" role="group">
                <button type="button" aria-pressed={silent} onClick={() => chooseSilent(true)} className={btn(silent)}>{labels.silentOn}</button>
                <button type="button" aria-pressed={!silent} onClick={() => chooseSilent(false)} className={btn(!silent)}>{labels.silentOff}</button>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}
