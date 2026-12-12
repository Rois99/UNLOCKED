'use client';

import { useState } from 'react';

/**
 * Picks the two workouts to merge (Roi): the first tap is the day that is
 * freed, the second the day that becomes the merged workout. Tapping a picked
 * day again clears from there. Sends `drop` and `into` with the form.
 */
export default function MergePicker({ days, names, texts }: {
  days: number[]; names: string[];
  texts: { hint: string; pickInto: string; /** With {drop} and {into} in it. */ ready: string; freed: string; merged: string; merge: string };
}) {
  const [drop, setDrop] = useState<number | null>(null);
  const [into, setInto] = useState<number | null>(null);
  const tap = (d: number) => {
    if (d === drop) { setDrop(null); setInto(null); return; }
    if (d === into) { setInto(null); return; }
    if (drop === null) setDrop(d);
    else setInto(d);
  };
  const ready = drop !== null && into !== null;
  return (
    <>
      {drop !== null && <input type="hidden" name="drop" value={drop} />}
      {into !== null && <input type="hidden" name="into" value={into} />}
      <p className="mt-0.5 text-xs text-soft">
        {ready ? texts.ready.replace('{drop}', names[drop!]).replace('{into}', names[into!]) : drop === null ? texts.hint : texts.pickInto}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {days.map((d) => {
          const role = d === drop ? 'freed' : d === into ? 'merged' : null;
          return (
            <button key={d} type="button" onClick={() => tap(d)} aria-pressed={role !== null}
              className={`press flex h-11 min-w-[64px] flex-col items-center justify-center rounded-[10px] border px-3 text-[13px] ${
                role === 'freed' ? 'border-line-2 text-muted'
                : role === 'merged' ? 'border-ember bg-ember-bg font-extrabold text-paper'
                : 'border-line-2 text-soft hover:border-line-3'}`}>
              <span className={role === 'freed' ? 'line-through' : undefined}>{names[d]}</span>
              {role && <span className="text-[10px] font-bold">{role === 'freed' ? texts.freed : texts.merged}</span>}
            </button>
          );
        })}
      </div>
      <button disabled={!ready} className="mt-3 h-11 w-full rounded-xl bg-paper text-sm font-extrabold text-ink disabled:opacity-40">{texts.merge}</button>
    </>
  );
}
