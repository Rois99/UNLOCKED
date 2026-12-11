'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Avatar from '@/components/avatar/Avatar';
import ExerciseDemo from '@/components/exercise/ExerciseDemo';
import { cueWords } from '@/components/exercise/ExerciseGuideView';
import { CupIcon, FlameIcon } from '@/components/ui/icons';
import { demoFor } from '@/lib/exercises/demos';
import type { Dictionary, Locale } from '@/lib/i18n/dictionaries';
import type { Muscle } from '@/lib/training/muscles';

type L = Dictionary['landing'];

const FRONT_LEVELS = { chest: 4, delts: 2, triceps: 4, biceps: 2, abs: 3, obliques: 1, quads: 4, calves: 1, forearms: 2 };
const BACK_LEVELS = { traps: 2, rdelts: 2, lats: 4, triceps: 4, lowback: 2, glutes: 4, hams: 2, calves: 2, forearms: 2 };
const PULSE: Muscle[] = ['chest', 'triceps', 'quads', 'lats', 'glutes'];
const COUNT = 5;
const EVERY_MS = 4000;

/**
 * The landing page's card deck: five cards that show what the app does,
 * turning by themselves every few seconds, by tap, by swipe or by the arrows.
 */
export default function LandingDeck({ l, locale }: { l: L; locale: Locale }) {
  const [i, setI] = useState(0);
  const [tick, setTick] = useState(0);   // restarts the auto-turn after a manual move
  const go = useCallback((d: number) => { setI((v) => (v + d + COUNT) % COUNT); setTick((t) => t + 1); }, []);

  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % COUNT), EVERY_MS);
    return () => clearInterval(id);
  }, [tick]);

  // Swipe: toward the reading direction's end goes forward.
  const start = useRef<number | null>(null);
  const rtl = locale === 'he';
  const onTouchStart = (e: React.TouchEvent) => { start.current = e.touches[0].clientX; };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (start.current === null) return;
    const dx = e.changedTouches[0].clientX - start.current;
    start.current = null;
    if (Math.abs(dx) < 40) return;
    go((dx < 0) !== rtl ? 1 : -1);
  };

  const demo = useMemo(() => demoFor('dip'), []);
  const mini = useMemo(() => ['pullup', 'dip', 'bodyweight_squat'].map((id) => demoFor(id)), []);
  const cues = useMemo(() => cueWords(locale), [locale]);
  const card = l.deck[i];

  return (
    <>
      <section className="relative mx-auto mt-[18px] h-[380px] w-[314px] max-w-[calc(100%-36px)]" aria-roledescription="carousel"
        onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div aria-hidden className="absolute inset-[16px_12px_-10px_-12px] rotate-[5deg] rounded-[30px] border border-[#222327] bg-[#141518] rtl:inset-[16px_-12px_-10px_12px] rtl:-rotate-[5deg]" />
        <div aria-hidden className="absolute inset-[8px_6px_-4px_-6px] rotate-[2.5deg] rounded-[30px] border border-[#25262B] bg-[#18191C] rtl:inset-[8px_-6px_-4px_6px] rtl:-rotate-[2.5deg]" />

        <div key={i} className="deck-in absolute inset-0 overflow-hidden rounded-[30px] border-[1.5px] border-[#3A2414] bg-[#16171A] shadow-[0_20px_60px_rgba(0,0,0,.5)]">
          <div className="relative h-[280px] bg-[#121316]">
            {i === 0 && (
              <>
                <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 42%, rgba(255,107,26,.18), rgba(0,0,0,0) 64%)' }} />
                <ExerciseDemo demo={demo} label={l.demoLabel} cues={cues} size="md"
                  className="absolute inset-x-0 bottom-0 top-0" svgClassName="absolute left-1/2 top-[22px] h-[250px] w-[250px] -translate-x-1/2" />
              </>
            )}
            {i === 1 && (
              <div className="absolute inset-x-4 top-[40px] overflow-hidden rounded-[20px] border border-[#3A2414] bg-[#16171A] p-3.5">
                <div aria-hidden className="glow-card pointer-events-none absolute -top-16 end-[-30px] h-[180px] w-[210px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(255,107,26,.24), rgba(255,107,26,0) 70%)' }} />
                <div className="relative">
                  <div className="text-[11px] font-extrabold text-[#FF8A3D]">{l.todayKick}</div>
                  <div className="mt-1 text-lg font-black leading-tight">{l.todayTitle}</div>
                  <div className="mt-2 flex gap-1.5">
                    {mini.map((d, k) => (
                      <div key={k} className="size-11 overflow-hidden rounded-xl bg-[#1C1D21]">
                        <ExerciseDemo demo={d} label="" size="sm" className="size-11" />
                      </div>
                    ))}
                  </div>
                  <div aria-hidden className="relative mt-2.5 h-12 overflow-hidden rounded-3xl border-[1.5px] border-[#3A2414] bg-ink [container-type:inline-size]">
                    <div className="demo-fill absolute inset-y-0 start-0 rounded-3xl bg-linear-to-r from-ember to-[#FF8A3D] rtl:bg-linear-to-l" />
                    <div className="absolute inset-0 flex items-center justify-center ps-10">
                      <span className="shimmer-text text-[13px] font-extrabold">{l.todayStart}</span>
                    </div>
                    <div className="demo-knob absolute start-1 top-1 flex size-9 items-center justify-center rounded-full bg-paper shadow-[0_3px_10px_rgba(0,0,0,.4)]">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0E0F11" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {i === 2 && (
              <div className="absolute left-1/2 top-[18px] flex -translate-x-1/2 gap-3">
                <div className="w-[92px]"><Avatar view="front" levels={FRONT_LEVELS} pulse={PULSE} label={l.mapFront} /></div>
                <div className="w-[92px]"><Avatar view="back" levels={BACK_LEVELS} pulse={PULSE} label={l.mapBack} /></div>
              </div>
            )}
            {i === 3 && (
              <div className="absolute inset-x-0 top-10 flex flex-col items-center gap-2.5">
                <FlameIcon size={64} className="flicker text-ember" />
                <div className="num text-[44px] leading-none">7 <span className="font-sans text-base text-[#9A9893]">{l.weeks}</span></div>
                <div className="grid w-[220px] grid-cols-8 gap-[5px]" dir="ltr">
                  {Array.from({ length: 8 }, (_, k) => (
                    <i key={k} className={`h-[22px] rounded-md ${k < 7 ? 'pop bg-ember' : 'bg-[#2C2D32]'}`} style={k < 7 ? { animationDelay: `${k * 0.05}s` } : undefined} />
                  ))}
                </div>
              </div>
            )}
            {i === 4 && (
              <div className="absolute inset-x-0 top-10 flex flex-col items-center gap-3.5">
                <div className="float flex size-[104px] items-center justify-center rounded-full bg-[#E2B55A] text-ink"><CupIcon size={52} /></div>
                <div className="flex flex-wrap justify-center gap-1.5 px-3">
                  {l.chips.map((c, k) => (
                    <span key={c} className={`inline-flex h-[26px] items-center rounded-[13px] border px-2.5 text-xs font-bold ${
                      k === 0 ? 'border-[#5C4A22] bg-[#1C1810] text-[#E2B55A]' : 'border-[#2C2D32] bg-[#1E1F23] text-soft'}`}>{c}</span>
                  ))}
                </div>
              </div>
            )}
            <span className="num absolute end-4 top-3.5 text-xs text-[#77757F]"><span dir="ltr">0{i + 1} / 05</span></span>
          </div>
          <div className="px-[18px] pt-3.5">
            <div className="text-[22px] font-black">{card.title}</div>
            <div className="mt-[3px] text-[13px] leading-[1.45] text-soft">{card.body}</div>
          </div>
        </div>
        <button type="button" onClick={() => go(1)} aria-label={l.nextCard} className="absolute inset-0 z-10 cursor-pointer bg-transparent" />
      </section>

      <div className="mx-10 mt-4 flex items-center justify-between">
        <button type="button" onClick={() => go(-1)} aria-label={l.prev}
          className="press flex size-[46px] items-center justify-center rounded-full border border-[#2C2D32] bg-[#1E1F23]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F4F2EF" strokeWidth="2.4" strokeLinecap="round" aria-hidden className="ltr:rotate-180"><path d="m9 6 6 6-6 6" /></svg>
        </button>
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: COUNT }, (_, k) => (
            <i key={k} className="h-2 rounded transition-all duration-300" style={{ width: k === i ? 22 : 8, background: k === i ? '#FF6B1A' : '#3A3B40' }} />
          ))}
        </div>
        <button type="button" onClick={() => go(1)} aria-label={l.next}
          className="press nudge flex size-[46px] items-center justify-center rounded-full bg-paper">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#0E0F11" strokeWidth="2.4" strokeLinecap="round" aria-hidden className="ltr:rotate-180"><path d="m15 6-6 6 6 6" /></svg>
        </button>
      </div>
    </>
  );
}
