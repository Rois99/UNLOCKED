'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Avatar from '@/components/avatar/Avatar';
import ExerciseDemo from '@/components/exercise/ExerciseDemo';
import { cueWords } from '@/components/exercise/ExerciseGuideView';
import Celebrate from '@/components/fx/Celebrate';
import CountUp from '@/components/fx/CountUp';
import type { AvatarLook } from '@/lib/avatar';
import { demoFor } from '@/lib/exercises/demos';
import { GENERAL_FACTS, MUSCLE_FACTS } from '@/lib/exercises/facts';
import type { Dictionary, Locale } from '@/lib/i18n/dictionaries';
import { sounds } from '@/lib/sound';
import { clock, nowMs } from '@/lib/time';
import type { RunnerExercise } from '@/app/workout/[id]/WorkoutRunner';

const demoOf = (e: RunnerExercise) => demoFor(e.exerciseId, { primary: e.primaryDb, measure: e.measure });
const primaryNames = (e: RunnerExercise) => e.guide.muscles.filter((m) => m.role === 'primary').map((m) => m.name);

function ExitButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex size-11 items-center justify-center rounded-xl bg-surface hover:bg-raised">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
    </button>
  );
}

/** A button that fills up by itself and fires when full (or when tapped). */
function AutoButton({ seconds, onGo, children, tone = 'ember' }: { seconds: number; onGo: () => void; children: React.ReactNode; tone?: 'ember' | 'gold' }) {
  const fired = useRef(false);
  const go = () => { if (!fired.current) { fired.current = true; onGo(); } };
  useEffect(() => {
    const id = setTimeout(go, seconds * 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds]);
  const gold = tone === 'gold';
  return (
    <button type="button" onClick={go}
      className={`relative flex h-[58px] w-full items-center justify-center overflow-hidden rounded-[18px] text-[17px] font-black ${gold ? 'bg-gold-bg text-gold-2' : 'bg-ember-bg text-ember-3'}`}>
      <span>{children}</span>
      {/* The filled part is a copy clipped from one side, so the text stays readable on both. */}
      <span aria-hidden className={`clip-fill absolute inset-0 flex items-center justify-center ${gold ? 'bg-gold text-gold-ink' : 'bg-ember text-ink'}`}
        style={{ ['--dur' as string]: `${seconds}s` }}>{children}</span>
    </button>
  );
}

// ── Set complete ────────────────────────────────────────────────────────────

export type Saved = {
  exercise:  RunnerExercise;
  value:     number;
  setNumber: number;
  /** Actual values of this exercise's sets so far, this one included. */
  values:    number[];
  finishes:  boolean;
};

export function SetDone({ saved, d, onNext, nextLabel }: { saved: Saved; d: Dictionary; onNext: () => void; nextLabel: string }) {
  const t = d.flow.done;
  const e = saved.exercise;
  const record = e.bestEver !== null && saved.value > e.bestEver || (e.bestEver === null && e.lastBest === null && saved.value > 0 && saved.setNumber === 1);
  const matched = !record && e.bestEver !== null && saved.value === e.bestEver;
  const head = record ? t.headRecord : matched ? t.headMatch : t.heads[(saved.setNumber + saved.value) % t.heads.length];
  const muscle = primaryNames(e)[0] ?? e.name;
  const prev = e.lastBest;
  const max = Math.max(saved.value, prev ?? 0, 1);

  useEffect(() => { if (!record) sounds.set(saved.setNumber); }, [record, saved.setNumber]);

  return (
    <div className="screen-in relative flex min-h-dvh flex-col overflow-hidden px-[18px] pb-[calc(20px+env(safe-area-inset-bottom))] pt-4">
      {record && <Celebrate sound="best" count={44} seed={saved.value + saved.setNumber} />}
      <div className="relative mx-auto mt-6 flex size-[230px] items-center justify-center">
        {[0, 0.8, 1.6].map((delay) => (
          <span key={delay} aria-hidden className={`ring-out absolute size-[120px] rounded-full border-2 ${record ? 'border-gold' : 'border-ember'}`} style={{ animationDelay: `${delay}s` }} />
        ))}
        <div className="relative text-center">
          <div className="text-xs text-muted">{e.name} · {d.flow.set.setOf(saved.setNumber, e.sets.length)}</div>
          {(record || matched) && (
            <div className={`pop mx-auto mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${record ? 'bg-gold text-gold-ink' : 'bg-ember-bg text-ember-2'}`}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="m12 2 3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z" /></svg>
              {record ? t.record : t.matched}
            </div>
          )}
          <CountUp value={saved.value} duration={900} className={`num block text-[96px] leading-none ${record ? 'text-gold' : 'text-paper'}`} />
          <div className="text-[13px] text-muted">{t.unit[e.measure]}</div>
        </div>
      </div>

      <h1 className="fade-up mt-2 text-center text-[26px] font-black">{head}</h1>
      <p className="fade-up mt-1 text-center text-sm text-soft" style={{ animationDelay: '.08s' }}>{record ? t.bodyRecord(muscle) : t.body(muscle)}</p>

      {prev !== null && (
        <section className="fade-up mt-5 grid grid-cols-2 gap-3 rounded-[20px] bg-surface p-3.5" style={{ animationDelay: '.14s' }}>
          {[{ label: t.prev, v: prev, c: 'bg-line-3' }, { label: t.today, v: saved.value, c: record ? 'bg-gold' : 'bg-ember' }].map((x) => (
            <div key={x.label}>
              <div className="flex items-baseline justify-between text-xs text-muted"><span>{x.label}</span><span className="num text-base text-paper">{x.v}</span></div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-raised"><div className={`grow-x h-full rounded-full ${x.c}`} style={{ width: `${(x.v / max) * 100}%` }} /></div>
            </div>
          ))}
        </section>
      )}

      <section className="mt-3 flex justify-center gap-2">
        {e.sets.map((s, i) => {
          const v = saved.values[i];
          return (
            <div key={s.id} className={`pop min-w-[74px] rounded-xl px-3 py-2 text-center ${v === undefined ? 'border border-dashed border-line-2' : i === saved.setNumber - 1 ? 'bg-ember-bg' : 'bg-surface'}`} style={{ animationDelay: `${0.2 + i * 0.08}s` }}>
              <div className="text-[11px] text-muted">{t.set(i + 1)}</div>
              <div className="num text-lg">{v ?? '·'}</div>
            </div>
          );
        })}
      </section>

      <div className="fade-up mt-3 flex items-center gap-2 rounded-2xl border border-line bg-surface p-3 text-[13px]" style={{ animationDelay: '.3s' }}>
        <span className="mpulse size-2.5 rounded-full bg-ember" />
        <b>{t.mapUpdated}</b><span className="text-muted">· {muscle}</span>
      </div>

      <div className="flex-1" />
      <div className="mt-5">
        <AutoButton seconds={record ? 4.5 : 3.2} onGo={onNext} tone={record ? 'gold' : 'ember'}>{nextLabel}</AutoButton>
      </div>
    </div>
  );
}

// ── Rest ────────────────────────────────────────────────────────────────────

export function Rest({ after, next, nextSetNumber, endsAt, total, locale, d, onAdd, onDone, onExit }: {
  after: RunnerExercise; next: RunnerExercise | null; nextSetNumber: number; endsAt: number; total: number;
  locale: Locale; d: Dictionary; onAdd: () => void; onDone: () => void; onExit: () => void;
}) {
  const t = d.flow.rest;
  const [now, setNow] = useState(nowMs);
  const [started] = useState(nowMs);
  useEffect(() => {
    const id = setInterval(() => setNow(nowMs()), 250);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const done = useRef(false);
  useEffect(() => {
    if (left === 0 && !done.current) { done.current = true; sounds.rest(); onDone(); }
  }, [left, onDone]);
  // The last three seconds tick, so you can get ready without looking.
  const ticked = useRef(left);
  useEffect(() => {
    if (left > 0 && left <= 3 && left < ticked.current) sounds.tick();
    ticked.current = left;
  }, [left]);

  const facts = useMemo(() => {
    const list = after.guide.primary.flatMap((m) => MUSCLE_FACTS[m] ?? []);
    return [...list, ...GENERAL_FACTS].map((f) => f[locale]);
  }, [after, locale]);
  const tip = facts[Math.floor((now - started) / 7000) % facts.length];
  const inhale = ((now - started) / 1000) % 8 < 4;

  const R = 116, C = 2 * Math.PI * R;
  const share = total > 0 ? Math.min(1, (endsAt - now) / (total * 1000)) : 0;
  const sameExercise = next?.id === after.id;

  return (
    <div className="screen-in flex min-h-dvh flex-col px-[18px] pb-[calc(20px+env(safe-area-inset-bottom))] pt-4">
      <header className="flex items-center justify-between">
        <ExitButton label={d.runner.exit} onClick={onExit} />
        <div className="text-center"><div className="text-base font-black">{t.title}</div><div className="text-xs text-muted">{t.after(after.name)}</div></div>
        <span className="w-11" />
      </header>

      <div className="relative mx-auto mt-5 size-[260px]">
        <svg viewBox="0 0 260 260" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="130" cy="130" r={R} fill="none" stroke="#1E1F23" strokeWidth="10" />
          <circle cx="130" cy="130" r={R} fill="none" stroke="#FF6B1A" strokeWidth="10" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - share)} style={{ transition: 'stroke-dashoffset .25s linear' }} />
        </svg>
        <div aria-hidden className="breathe absolute inset-[46px] rounded-full bg-[radial-gradient(circle,rgba(255,107,26,.28),rgba(255,107,26,.06)_70%)]" />
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div role="timer" className="num text-[58px] leading-none" dir="ltr">{clock(left)}</div>
          <div key={inhale ? 'in' : 'out'} className="cue-in mt-2 text-sm font-bold text-ember-2">{inhale ? t.inhale : t.exhale}</div>
        </div>
      </div>

      <div className="mt-4 flex justify-center gap-2">
        <button type="button" onClick={onAdd} className="h-11 rounded-full border border-line-2 px-4 text-sm font-bold">{t.plus30}</button>
        <button type="button" onClick={onDone} className="h-11 rounded-full px-4 text-sm font-bold text-ember-2">{t.skip}</button>
      </div>

      {next && (
        <section className="fade-up mt-4 flex items-center gap-3 rounded-[20px] border border-line bg-surface p-2.5">
          <div className="size-[76px] flex-none overflow-hidden rounded-2xl bg-[#131417]">
            <ExerciseDemo demo={demoOf(next)} label={next.name} size="sm" className="size-[76px]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold text-ember-2">{t.nextSet}</div>
            <div className="truncate text-[17px] font-black">{next.name}</div>
            <div className="text-xs text-muted">{t.setLine(nextSetNumber, next.sets.length, next.sets[nextSetNumber - 1]?.planned ?? 0, d.workout.unit[next.measure])}</div>
          </div>
        </section>
      )}

      <section className="mt-3 min-h-[86px] rounded-[20px] bg-[#141518] p-3.5">
        <div className="text-[11px] font-bold text-gold-soft">{t.didYouKnow}</div>
        <p key={tip} className="fade-in mt-1 text-[13px] leading-snug text-soft">{tip}</p>
      </section>

      <div className="flex-1" />
      <button type="button" onClick={onDone} className="sweep mt-4 flex h-[58px] w-full items-center justify-center rounded-[18px] bg-ember text-[17px] font-black text-ink">
        {sameExercise || !next ? t.ready : t.readyNext}
      </button>
    </div>
  );
}

// ── Next exercise ───────────────────────────────────────────────────────────

export function NextUp({ prev, next, index, count, segments, locale, d, onGo, onExit, superset }: {
  prev: RunnerExercise | null; next: RunnerExercise; index: number; count: number;
  /** The other half of a superset: no rest, straight on. */
  superset?: boolean;
  segments: ('done' | 'current' | 'todo')[]; locale: Locale; d: Dictionary; onGo: () => void; onExit: () => void;
}) {
  const t = d.flow.next;
  const [left, setLeft] = useState(5);
  const [held, setHeld] = useState(false);
  const cues = useMemo(() => cueWords(locale), [locale]);
  const fired = useRef(false);
  const go = () => { if (!fired.current) { fired.current = true; sounds.go(); onGo(); } };
  useEffect(() => {
    if (held) return;
    if (left === 0) { go(); return; }
    const id = setTimeout(() => { setLeft(left - 1); if (left <= 4) sounds.tick(); }, 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, held]);

  const on = primaryNames(next);
  const resting = prev ? prev.guide.muscles.filter((m) => m.role === 'primary' && !next.guide.primary.includes(m.m)).map((m) => m.name) : [];
  const prevTotal = prev ? prev.sets.reduce((s, x) => s + (x.actual ?? 0), 0) : 0;

  return (
    <div className="screen-in flex min-h-dvh flex-col px-[18px] pb-[calc(20px+env(safe-area-inset-bottom))] pt-4">
      <header className="flex items-center justify-between">
        <ExitButton label={d.runner.exit} onClick={onExit} />
        <span className="text-[13px] text-muted">{t.of(index + 1, count)}</span>
        <span className="w-11" />
      </header>
      <div className="mt-3.5 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${Math.max(1, segments.length)}, minmax(0, 1fr))` }} aria-hidden>
        {segments.map((s, i) => (
          <i key={i} className={`h-[5px] overflow-hidden rounded-[3px] ${s === 'done' ? 'bg-ember' : 'bg-line-2'}`}>
            {s === 'current' && <span className="fill-x block h-full bg-paper" style={{ ['--dur' as string]: '1.2s' }} />}
          </i>
        ))}
      </div>

      {prev && (
        <div className="fade-up mt-4 flex items-center justify-center gap-1.5 text-[13px] text-soft">
          <span className="flex size-5 items-center justify-center rounded-full bg-ember text-[11px] text-ink">✓</span>
          {superset ? t.supersetLine(prev.name) : t.doneLine(prev.name, prevTotal, d.workout.unit[prev.measure])}
        </div>
      )}

      <section key={next.id} className="card-in mt-4 overflow-hidden rounded-[26px] border border-divider bg-[#131417]">
        <div className="relative h-[260px]">
          <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 42%, rgba(255,107,26,.16), rgba(255,107,26,0) 62%)' }} />
          <ExerciseDemo demo={demoOf(next)} label={next.name} cues={cues} size="lg" className="absolute inset-0" />
        </div>
        <div className="px-4 pb-4">
          <h1 className="text-[34px] font-black leading-none">{next.name}</h1>
          <div className="num mt-1 text-sm text-ember-2">{next.sets.length} × {next.sets[0]?.planned ?? 0} {d.workout.unit[next.measure]}</div>
          {next.standard && <p className="mt-2 text-[13px] leading-snug text-soft">{next.standard}</p>}
        </div>
      </section>

      <div className="mt-4 text-xs font-bold text-muted">{t.nowOn}</div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {on.map((m, i) => <span key={m} className="pop rounded-full border border-ember-line bg-ember-bg px-3 py-1.5 text-xs font-bold text-[#FF9A5C]" style={{ animationDelay: `${0.3 + i * 0.08}s` }}>{m}</span>)}
        {resting.map((m, i) => <span key={m} className="pop rounded-full border border-line-2 px-3 py-1.5 text-xs text-muted" style={{ animationDelay: `${0.5 + i * 0.08}s` }}>{t.resting(m)}</span>)}
      </div>

      <div className="flex-1" />
      <div className="mt-5 flex gap-2">
        {!held && <button type="button" onClick={() => setHeld(true)} className="h-[58px] rounded-[18px] border border-line-2 px-5 text-sm font-bold text-soft">{t.hold}</button>}
        <button type="button" onClick={go} className="sweep flex h-[58px] flex-1 items-center justify-center rounded-[18px] bg-ember text-[17px] font-black text-ink">
          {held || left === 0 ? t.go : t.startIn(left)}
        </button>
      </div>
    </div>
  );
}

// ── About sheet ─────────────────────────────────────────────────────────────

export function AboutSheet({ e, d, look, onClose, onFull }: { e: RunnerExercise; d: Dictionary; look: AvatarLook; onClose: () => void; onFull: () => void }) {
  const t = d.flow.sheet;
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const prim = e.guide.muscles.filter((m) => m.role === 'primary').map((m) => m.name);
  const sec = e.guide.muscles.filter((m) => m.role !== 'primary').map((m) => m.name);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 fade-in" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={e.name} onClick={(ev) => ev.stopPropagation()}
        className="sheet-in max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] border-t border-line-2 bg-surface px-[18px] pt-2.5"
        style={{ paddingBottom: 'calc(20px + env(safe-area-inset-bottom, 0px))' }}>
        <div className="mx-auto h-[5px] w-10 rounded-full bg-line-3" aria-hidden />
        <div className="mt-2.5 flex items-center justify-between">
          <div><div className="text-xs font-bold text-ember-2">{e.track}</div><h2 className="text-2xl font-black">{t.title}</h2></div>
          <ExitButton label={d.flow.learn.close} onClick={onClose} />
        </div>
        <div className="mt-3 flex items-center gap-3.5 rounded-[18px] bg-[#111214] p-3">
          <div className="pop w-[70px]" style={{ animationDelay: '.1s' }}><Avatar view="back" look={look} levels={e.guide.levels} pulse={e.guide.primary} label={d.flow.learn.back2} /></div>
          <div className="pop w-[70px]" style={{ animationDelay: '.2s' }}><Avatar view="front" look={look} levels={e.guide.levels} pulse={e.guide.primary} label={d.flow.learn.front} /></div>
          <div className="flex-1 text-xs leading-normal">
            <div className="flex items-center gap-1.5 text-[13px] font-extrabold"><i className="size-[9px] rounded-[3px] bg-ember" />{t.roles.primary}</div>
            <div className="mb-2 text-soft">{prim.join(', ')}</div>
            <div className="flex items-center gap-1.5 text-[13px] font-extrabold"><i className="size-[9px] rounded-[3px] bg-[#8A4318]" />{t.roles.secondary}</div>
            <div className="text-soft">{sec.join(', ')}</div>
          </div>
        </div>
        <div className="mt-3.5 text-[13px] font-extrabold">{t.remember}</div>
        <div className="mt-2 flex flex-col gap-2.5">
          {e.guide.cues.map((c, i) => (
            <div key={i} className="fade-up flex items-start gap-2.5" style={{ animationDelay: `${0.1 + i * 0.06}s` }}>
              <span className="flex size-6 flex-none items-center justify-center rounded-full bg-ember-bg text-xs font-extrabold text-ember-2">{i + 1}</span>
              <div className="text-[13px] leading-snug text-soft"><b className="text-paper">{c.title}.</b> {c.text}</div>
            </div>
          ))}
        </div>
        <button type="button" onClick={onFull} className="mt-4 flex h-[52px] w-full items-center justify-center rounded-2xl bg-[#26272C] text-[15px] font-extrabold">{t.full}</button>
      </div>
    </div>
  );
}
