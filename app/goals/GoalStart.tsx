'use client';

import { useState } from 'react';

type Start = {
  topMin:   number;
  suggest:  number | null;
  stages:   { stage: number; label: string }[];   // lower stages, highest first
  /** Ready-made text (functions can't cross to the client). */
  text:     { count: string; note: string | null; noteWarn: boolean; hint: string; below: string; startTop: string };
};
type Option = { value: string; label: string; personal: boolean; start: Start };

/**
 * The add-goal fields: what kind of goal (a trophy or a personal number), and
 * the opening question for that choice. A trophy asks about its own exercise,
 * so "50 squats" asks about squats, not a harder variation.
 */
export function GoalStart({ trackId, options, labels, field }: {
  trackId: string; options: Option[]; labels: { kind: string; target: string }; field: string;
}) {
  const [value, setValue] = useState(options[0].value);
  const opt = options.find((o) => o.value === value) ?? options[0];
  return (
    <>
      <label className="mt-3 block text-xs text-muted" htmlFor={`choice-${trackId}`}>{labels.kind}</label>
      <select id={`choice-${trackId}`} name="choice" value={value} onChange={(e) => setValue(e.target.value)} className={field}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {opt.personal && (
        <>
          <label className="mt-2 block text-xs text-muted" htmlFor={`target-${trackId}`}>{labels.target}</label>
          <input id={`target-${trackId}`} name="target" type="number" inputMode="numeric" min={1} max={999} className={field} />
        </>
      )}
      <StartCount key={value} trackId={trackId} {...opt.start} field={field} />
    </>
  );
}
export default GoalStart;

type Props = Start & { trackId: string; field: string };

/**
 * "How many can you do today?" pre-filled from the user's own history.
 * At or above the top stage's minimum the goal starts at the top stage with
 * that number as its baseline; below it, the user picks an easier stage.
 */
function StartCount({ trackId, topMin, suggest, stages, text, field }: Props) {
  const [count, setCount] = useState(suggest !== null ? String(suggest) : '');
  const n = Number(count);
  const top = count !== '' && Number.isInteger(n) && n >= topMin;

  return (
    <>
      <label className="mt-3 block text-xs text-muted" htmlFor={`count-${trackId}`}>{text.count}</label>
      <input id={`count-${trackId}`} name="count" type="number" inputMode="numeric" min={0} max={999} value={count}
        onChange={(e) => setCount(e.target.value)} required className={`${field} num text-lg`} />
      {text.note
        ? <p className={`mt-2 rounded-xl px-3 py-2 text-xs leading-normal ${text.noteWarn ? 'fade-in border border-gold-line bg-gold-bg text-gold-soft' : 'bg-ink/50 text-ember-2'}`}>{text.note}</p>
        : <p className="mt-1.5 text-[11px] text-muted">{text.hint}</p>}
      {top ? (
        <p className="mt-2 text-xs text-soft">{text.startTop}</p>
      ) : count !== '' && stages.length > 0 && (
        <div className="fade-in">
          <label className="mt-2 block text-xs text-muted" htmlFor={`stage-${trackId}`}>{text.below}</label>
          <select id={`stage-${trackId}`} name="stage" defaultValue={stages[0].stage} className={field}>
            {stages.map((s) => <option key={s.stage} value={s.stage}>{s.label}</option>)}
          </select>
        </div>
      )}
    </>
  );
}
