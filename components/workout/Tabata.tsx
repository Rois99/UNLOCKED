'use client';

import { useEffect, useRef, useState } from 'react';
import ExerciseDemo from '@/components/exercise/ExerciseDemo';
import type { Demo } from '@/lib/exercises/demos';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { nowMs } from '@/lib/time';
import { sounds, unlockAudio } from '@/lib/sound';

type Phase = 'idle' | 'ready' | 'work' | 'rest' | 'done';

const READY_SECONDS = 5;

/**
 * One Tabata block: a 5 s get-ready, then `rounds` × (work, rest). The timer
 * leads; the user only moves. Times run off the wall clock (endsAt), so a
 * locked phone or a slow tab never stretches a round. Beeps on every switch
 * and on the last three seconds of work.
 */
export default function Tabata({ name, demo, rounds, work, rest, index, count, d, onDone, onSkip, onExit }: {
  name: string; demo: Demo; rounds: number; work: number; rest: number;
  /** This block's place in the workout's Tabata blocks (1-based) and how many there are. */
  index: number; count: number;
  d: Dictionary;
  onDone: (roundsDone: number) => void; onSkip: () => void; onExit: () => void;
}) {
  const r = d.styles.runner;
  const [st, setSt] = useState<{ phase: Phase; round: number; endsAt: number }>({ phase: 'idle', round: 1, endsAt: 0 });
  const [pausedLeft, setPausedLeft] = useState<number | null>(null);
  const [now, setNow] = useState(nowMs);
  const stRef = useRef(st);
  const lastBeep = useRef<number | null>(null);
  const doneRef = useRef(onDone);
  useEffect(() => { doneRef.current = onDone; }, [onDone]);
  const { phase, round, endsAt } = st;

  // One clock tick: moves to the next phase when time is up, beeps on the last 3 seconds.
  useEffect(() => {
    if (phase === 'idle' || phase === 'done' || pausedLeft !== null) return;
    const id = setInterval(() => {
      const t = nowMs();
      setNow(t);
      const cur = stRef.current;
      const secs = Math.ceil((cur.endsAt - t) / 1000);
      if ((cur.phase === 'ready' || cur.phase === 'rest') && secs <= 3 && secs > 0 && lastBeep.current !== secs) {
        lastBeep.current = secs;
        sounds.tick();
      }
      if (t < cur.endsAt) return;
      lastBeep.current = null;
      let next = cur;
      if (cur.phase === 'ready') { sounds.go(); next = { ...cur, phase: 'work', endsAt: t + work * 1000 }; }
      else if (cur.phase === 'work' && cur.round >= rounds) {
        sounds.finish();
        next = { ...cur, phase: 'done' };
        setTimeout(() => doneRef.current(rounds), 1600);
      } else if (cur.phase === 'work') { sounds.rest(); next = { ...cur, phase: 'rest', endsAt: t + rest * 1000 }; }
      else if (cur.phase === 'rest') { sounds.go(); next = { phase: 'work', round: cur.round + 1, endsAt: t + work * 1000 }; }
      stRef.current = next;
      setSt(next);
    }, 100);
    return () => clearInterval(id);
  }, [phase, pausedLeft, rounds, work, rest]);

  const leftMs = pausedLeft ?? Math.max(0, endsAt - now);
  const left = Math.ceil(leftMs / 1000);

  const start = () => {
    unlockAudio();
    sounds.tap();
    const t = nowMs();
    const next = { phase: 'ready' as Phase, round: 1, endsAt: t + READY_SECONDS * 1000 };
    stRef.current = next;
    setSt(next);
    setNow(t);
  };
  const togglePause = () => {
    const t = nowMs();
    if (pausedLeft === null) { setPausedLeft(Math.max(0, endsAt - t)); return; }
    const next = { ...stRef.current, endsAt: t + pausedLeft };
    stRef.current = next;
    setSt(next);
    setNow(t);
    setPausedLeft(null);
  };

  const total = phase === 'work' ? work : phase === 'rest' ? rest : READY_SECONDS;
  const share = phase === 'idle' || phase === 'done' ? 1 : Math.min(1, leftMs / (total * 1000));
  const R = 112, C = 2 * Math.PI * R;
  const isWork = phase === 'work';
  const color = isWork ? '#FF6B1A' : phase === 'rest' ? '#5AA9E6' : '#E2B55A';
  const label = phase === 'work' ? r.work : phase === 'rest' ? r.rest : phase === 'ready' ? r.ready : phase === 'done' ? r.blockDone : r.block;

  return (
    <div className="screen-in flex min-h-dvh flex-col px-[18px] pb-[calc(20px+env(safe-area-inset-bottom))] pt-4"
      style={{ background: isWork ? 'radial-gradient(circle at 50% 30%, rgba(255,107,26,.18), transparent 65%)' : undefined }}>
      <header className="flex items-center justify-between">
        <button type="button" aria-label={d.runner.exit} onClick={onExit}
          className="flex size-11 items-center justify-center rounded-xl bg-surface hover:bg-raised">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <div className="min-w-0 text-center">
          <div className="text-xs font-extrabold text-[#FF8A3D]">{r.block}{count > 1 ? ` ${index}/${count}` : ''}</div>
          <div className="truncate text-base font-black">{name}</div>
        </div>
        <span className="size-11" />
      </header>

      <div className="mt-3 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${rounds}, minmax(0, 1fr))` }} aria-hidden>
        {Array.from({ length: rounds }, (_, i) => {
          const n = i + 1;
          const state = phase === 'done' || n < round || (n === round && phase === 'rest') ? 'done' : n === round && phase === 'work' ? 'now' : 'todo';
          return <i key={n} className={`h-[6px] rounded-[3px] transition-colors duration-300 ${state === 'done' ? 'bg-ember' : state === 'now' ? 'tick bg-paper' : 'bg-line-2'}`} />;
        })}
      </div>

      <div className="relative mx-auto mt-6 size-[260px]">
        <svg viewBox="0 0 260 260" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="130" cy="130" r={R} fill="none" stroke="#26272C" strokeWidth="12" />
          <circle cx="130" cy="130" r={R} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - share)} style={{ transition: 'stroke-dashoffset .1s linear, stroke .3s' }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center" aria-live="polite">
          <span className="text-sm font-extrabold" style={{ color }}>{label}</span>
          {phase === 'idle' ? (
            <span className="num mt-1 text-[64px] leading-none">{work}/{rest}</span>
          ) : phase === 'done' ? (
            <span className="pop mt-2 flex size-20 items-center justify-center rounded-full bg-ember text-ink">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 5 5 9-10" /></svg>
            </span>
          ) : (
            <span key={`${phase}${round}`} className={`num mt-1 text-[96px] leading-none ${isWork ? 'bump' : ''}`}>{left}</span>
          )}
          {phase !== 'idle' && phase !== 'done' && <span className="mt-1 text-[13px] text-muted">{r.round(round, rounds)}</span>}
        </div>
      </div>

      <div className="relative mx-auto mt-4 h-[150px] w-full max-w-[300px] overflow-hidden rounded-[22px] border border-divider bg-[#131417]">
        <ExerciseDemo demo={demo} label={name} size="sm" playing={phase === 'work' || phase === 'idle' || phase === 'ready'} force className="absolute inset-0" />
      </div>

      <p className="mt-3 text-center text-[13px] leading-normal text-soft">{r.hint}</p>

      <div className="mt-auto pt-4">
        {phase === 'idle' ? (
          <button type="button" onClick={start} className="sweep flex h-[58px] w-full items-center justify-center rounded-[18px] bg-ember text-lg font-black text-ink">
            {r.start}
          </button>
        ) : phase !== 'done' && (
          <button type="button" onClick={togglePause}
            className="flex h-[58px] w-full items-center justify-center rounded-[18px] border-[1.5px] border-line-3 text-lg font-black">
            {pausedLeft === null ? r.pause : r.resume}
          </button>
        )}
        {phase !== 'done' && (
          <button type="button" onClick={onSkip} className="mt-2 h-11 w-full rounded-xl text-[13px] font-bold text-muted hover:text-soft">
            {r.skipBlock}
          </button>
        )}
      </div>
    </div>
  );
}
