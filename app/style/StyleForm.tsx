'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { savePrefs } from './actions';

type Option = { key: string; name: string; blurb: string };

export default function StyleForm({ styles, future, goals, splits, style, goal, split, splitTexts, levels, level, levelTexts, texts, disabled }: {
  styles: Option[]; future: Option[]; goals: Option[]; splits: (Option & { tag?: string })[]; style: string; goal: string | null; split: string;
  splitTexts: { title: string; sub: string; yours: string; warn: string | null };
  levels: Option[]; level: string; levelTexts: { title: string; sub: string };
  texts: { styleTitle: string; goalTitle: string; goalSub: string; soon: string; save: string; saved: string; weightsHint: string; failed: string };
  disabled: boolean;
}) {
  const router = useRouter();
  const [st, setSt] = useState(style);
  const [g, setG] = useState(goal ?? 'general');
  const [sp, setSp] = useState(split);
  const [lv, setLv] = useState(level);
  const [state, setState] = useState<'idle' | 'saved' | 'failed'>('idle');
  const [pending, start] = useTransition();
  const save = () => start(async () => {
    const f = new FormData();
    f.set('style', st);
    f.set('body_goal', g);
    f.set('split', sp);
    f.set('intensity', lv);
    const r = await savePrefs(f);
    setState(r.ok ? 'saved' : 'failed');
    if (r.ok) router.refresh();
  });
  const card = (on: boolean) => `press flex w-full flex-col items-start rounded-2xl border p-3.5 text-start ${on ? 'border-ember bg-ember-bg' : 'border-line bg-surface hover:border-line-2'}`;

  return (
    <div className="mx-[18px] mt-4 space-y-5">
      <section>
        <h2 className="text-sm font-extrabold">{texts.styleTitle}</h2>
        <div className="mt-2 space-y-2">
          {styles.map((o) => (
            <button data-sound="select" key={o.key} type="button" aria-pressed={st === o.key} onClick={() => { setSt(o.key); setState('idle'); }} className={card(st === o.key)}>
              <span className="text-[15px] font-black">{o.name}</span>
              <span className="mt-0.5 text-xs text-soft">{o.blurb}</span>
            </button>
          ))}
          {future.map((o) => (
            <div key={o.key} className="flex w-full items-center justify-between rounded-2xl border border-dashed border-line-2 p-3.5 opacity-70">
              <span><span className="block text-[15px] font-black">{o.name}</span><span className="mt-0.5 block text-xs text-soft">{o.blurb}</span></span>
              <span className="rounded-md bg-raised px-2 py-0.5 text-[11px] font-bold text-muted">{texts.soon}</span>
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-muted">{texts.weightsHint}</p>
      </section>

      <section>
        <h2 className="text-sm font-extrabold">{texts.goalTitle}</h2>
        <p className="mt-0.5 text-xs text-muted">{texts.goalSub}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {goals.map((o) => (
            <button data-sound="select" key={o.key} type="button" aria-pressed={g === o.key} onClick={() => { setG(o.key); setState('idle'); }} className={card(g === o.key)}>
              <span className="text-[15px] font-black">{o.name}</span>
              <span className="mt-0.5 text-[11px] leading-snug text-soft">{o.blurb}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-extrabold">{splitTexts.title}</h2>
        <p className="mt-0.5 text-xs text-muted">{splitTexts.sub}</p>
        <div className="mt-2 space-y-2">
          {splits.map((o) => (
            <button data-sound="select" key={o.key} type="button" aria-pressed={sp === o.key} onClick={() => { setSp(o.key); setState('idle'); }} className={card(sp === o.key)}>
              <span className="flex items-center gap-2 text-[15px] font-black">{o.name}
                {o.tag && <span className="rounded-md bg-ember px-1.5 py-0.5 text-[10px] font-extrabold text-ink">{o.tag}</span>}
              </span>
              <span className="mt-0.5 text-xs text-soft">{o.blurb}</span>
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-muted">{splitTexts.yours}</p>
        {splitTexts.warn && sp === 'ppl' && <p className="mt-1 text-[11px] font-bold text-ember-soft">{splitTexts.warn}</p>}
      </section>

      <section>
        <h2 className="text-sm font-extrabold">{levelTexts.title}</h2>
        <p className="mt-0.5 text-xs text-muted">{levelTexts.sub}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {levels.map((o) => (
            <button data-sound="select" key={o.key} type="button" aria-pressed={lv === o.key} onClick={() => { setLv(o.key); setState('idle'); }} className={card(lv === o.key)}>
              <span className="text-[15px] font-black">{o.name}</span>
              <span className="mt-0.5 text-[11px] leading-snug text-soft">{o.blurb}</span>
            </button>
          ))}
        </div>
      </section>

      <button type="button" disabled={pending || disabled} onClick={save}
        className="flex h-[54px] w-full items-center justify-center rounded-[18px] bg-ember text-base font-black text-ink disabled:opacity-50">
        {state === 'saved' ? texts.saved : texts.save}
      </button>
      {state === 'failed' && <p className="text-[13px] font-bold text-ember-soft">{texts.failed}</p>}
    </div>
  );
}
