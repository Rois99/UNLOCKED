'use client';

import { memo, useCallback, useMemo, useState } from 'react';
import ExerciseDemo from '@/components/exercise/ExerciseDemo';
import { cueWords } from '@/components/exercise/ExerciseGuideView';
import type { Demo } from '@/lib/exercises/demos';
import type { Dictionary, Locale } from '@/lib/i18n/dictionaries';

/**
 * The heart of the active set: the figure doing the exercise at the right
 * tempo, the cue word for each moment, the working muscles lighting up with
 * it, pause and half speed. Its own component, so the demo's phase changes
 * never re-render the rest of the workout screen.
 */
function SetStage({ demo, name, chips, locale, d, height = 330 }: {
  demo: Demo; name: string; chips: string[]; locale: Locale; d: Dictionary; height?: number;
}) {
  const s = d.flow.set;
  const [paused, setPaused] = useState(false);
  const [slow, setSlow] = useState(false);
  const [on, setOn] = useState(false);
  const [touched, setTouched] = useState(false);
  const cues = useMemo(() => cueWords(locale), [locale]);
  const onPhase = useCallback((v: boolean) => setOn(v), []);
  const tempo = demo.tempo;

  return (
    <section className="relative mx-[18px] mt-3 overflow-hidden rounded-[26px] border border-divider bg-[#131417]" style={{ height }}>
      <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 38%, rgba(255,107,26,.16), rgba(255,107,26,0) 62%)' }} />
      <span className="absolute end-4 top-3.5 z-10 inline-flex h-[26px] items-center gap-1.5 rounded-[13px] bg-raised px-2.5 text-[11px] text-soft">
        {tempo ? <><span className="num" dir="ltr">{tempo.join('·')}</span> {s.tempo}</> : s.hold}
      </span>
      <ExerciseDemo
        demo={demo} label={name} cues={cues} size="lg" playing={!paused} speed={slow ? 0.5 : 1}
        force={touched} onPhase={onPhase}
        className="absolute inset-x-0 bottom-[60px] top-0" svgClassName="absolute inset-x-0 bottom-0 top-9 h-[calc(100%-36px)] w-full"
      />
      <div className="absolute inset-x-3 bottom-3 z-10 flex items-center gap-2">
        <button type="button" onClick={() => { setPaused(!paused); setTouched(true); }} aria-label={paused ? s.play : s.pause}
          className="flex size-11 items-center justify-center rounded-full bg-[#26272C]">
          {paused
            ? <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 4.5v15l12-7.5z" /></svg>
            : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><rect x="6" y="4.5" width="4" height="15" rx="1" /><rect x="14" y="4.5" width="4" height="15" rx="1" /></svg>}
        </button>
        <button type="button" onClick={() => { setSlow(!slow); setTouched(true); }} aria-pressed={slow}
          className="h-11 rounded-[22px] bg-[#26272C] px-3.5 text-[13px] font-bold">
          {slow ? s.normal : s.slow}
        </button>
        <span className="flex-1" />
        <div className="flex flex-wrap justify-end gap-1.5">
          {chips.slice(0, 2).map((c) => (
            <span key={c} className={`inline-flex h-[30px] items-center gap-1.5 rounded-[15px] border px-2.5 text-xs font-bold transition-colors duration-300 ${
              on ? 'border-ember-line bg-ember-bg text-[#FF9A5C]' : 'border-line-2 bg-raised text-muted'}`}>
              <i className={`size-[7px] rounded-full transition-colors duration-300 ${on ? 'bg-ember' : 'bg-line-3'}`} />{c}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

export default memo(SetStage);
