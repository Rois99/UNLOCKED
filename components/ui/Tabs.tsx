'use client';

import { useId, useState } from 'react';

/**
 * Tabs whose panels are rendered on the server and passed in. Only the tab
 * state lives on the client, so switching is instant and the bundle stays tiny.
 */
export default function Tabs({
  labels, panels, variant = 'segment', label,
}: { labels: string[]; panels: React.ReactNode[]; variant?: 'segment' | 'chips'; label: string }) {
  const [active, setActive] = useState(0);
  const id = useId();
  return (
    <>
      <div role="tablist" aria-label={label}
        className={variant === 'segment'
          ? 'grid gap-1.5 rounded-xl bg-ink p-1'
          : 'flex flex-wrap gap-1.5'}
        style={variant === 'segment' ? { gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))` } : undefined}>
        {labels.map((l, i) => {
          const on = i === active;
          return (
            <button key={l} type="button" role="tab" id={`${id}-t${i}`} aria-selected={on} aria-controls={`${id}-p${i}`}
              onClick={() => setActive(i)}
              className={variant === 'segment'
                ? `h-[38px] rounded-[9px] text-[13px] ${on ? 'bg-paper font-extrabold text-ink' : 'text-muted hover:text-soft'}`
                : `h-9 rounded-[10px] border px-3 text-[13px] ${on ? 'border-paper bg-paper font-extrabold text-ink' : 'border-line-2 text-soft hover:border-line-3'}`}>
              {l}
            </button>
          );
        })}
      </div>
      {panels.map((p, i) => (
        <div key={i} role="tabpanel" id={`${id}-p${i}`} aria-labelledby={`${id}-t${i}`} hidden={i !== active}>
          {p}
        </div>
      ))}
    </>
  );
}
