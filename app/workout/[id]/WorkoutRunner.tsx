'use client';

import { memo, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { BodyArea, EndReason, ExerciseStatus, MeasureType, SwapReason } from '@/types';
import { dictionaries, type Dictionary, type Locale } from '@/lib/i18n/dictionaries';
import { clock, nowMs } from '@/lib/time';
import { sounds, unlockAudio } from '@/lib/sound';
import { finishWorkout, logSet, reportPain, skipExercise, swapExercise } from '../actions';

export type RunnerExercise = {
  id:           string;
  name:         string;
  track:        string;
  standard:     string;
  tips:         string;
  bodyAreas:    BodyArea[];
  measure:      MeasureType;
  stage:        number | null;
  accessory:    boolean;
  status:       ExerciseStatus;
  restSeconds:  number;
  sets:         { id: string; number: number; planned: number; actual: number | null }[];
  lastBest:     number | null;   // best set last time
  bestEver:     number | null;   // best set in any earlier workout
  alternatives: { exerciseId: string; name: string; stage: number | null }[];
};

interface Props {
  workoutId: string;
  startedAt: string | null;
  exercises: RunnerExercise[];
  locale:    Locale;
  areas:     Record<string, string>;
}

type Sheet = null | 'swap' | 'pain' | 'leave';

/**
 * The active-workout screen from the design: one exercise at a time, a big
 * stepper pre-filled with the plan, one tap to save. Saves are optimistic:
 * the screen moves on at once and the server confirms in the background.
 */
export default function WorkoutRunner({ workoutId, startedAt, exercises, locale, areas }: Props) {
  const d = dictionaries[locale];
  const t = d.workout, r = d.runner;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [sheet, setSheet] = useState<Sheet>(null);

  const [localActual,  setLocalActual]  = useState<Record<string, number>>({});
  const [localSkipped, setLocalSkipped] = useState<string[]>([]);
  const merged = exercises.map((e) => {
    const sets = e.sets.map((s) => ({ ...s, actual: s.actual ?? localActual[s.id] ?? null }));
    let status = e.status;
    if (status === 'pending' && localSkipped.includes(e.id)) status = 'skipped';
    if (status === 'pending' && sets.every((s) => s.actual !== null)) status = 'done';
    return { ...e, sets, status };
  });

  // Swapped rows stay in the data (for history) but are hidden.
  const visible = merged.filter((e) => e.status !== 'swapped');
  const current = visible.find((e) => e.status === 'pending') ?? null;
  const index   = current ? visible.indexOf(current) : visible.length - 1;
  const nextSet = current?.sets.find((s) => s.actual === null) ?? null;
  const left    = visible.filter((e) => e.status === 'pending').length;
  const after   = current ? visible.slice(index + 1).find((e) => e.status === 'pending') ?? null : null;

  const [edits, setEdits] = useState<Record<string, number>>({});
  const value = nextSet ? (edits[nextSet.id] ?? nextSet.planned) : 0;
  const bump = (delta: number) => {
    if (!nextSet) return;
    unlockAudio();
    sounds.tap();
    setEdits({ ...edits, [nextSet.id]: Math.max(0, Math.min(999, value + delta)) });
  };

  const [restEnd, setRestEnd] = useState<number | null>(null);

  const run = (fn: () => Promise<unknown>, done?: () => void) =>
    startTransition(async () => {
      await fn();
      done?.();
      router.refresh();
    });

  const saveSet = () => {
    if (!current || !nextSet) return;
    const isLastSetOfExercise = current.sets.filter((s) => s.actual === null).length === 1;
    const finishesWorkout = isLastSetOfExercise && left === 1;
    const setId = nextSet.id, v = value;
    unlockAudio();
    if (!finishesWorkout) sounds.set();
    setLocalActual((m) => ({ ...m, [setId]: v }));
    if (finishesWorkout) {
      run(async () => { await logSet(setId, v); await finishWorkout(workoutId); });
      return;
    }
    setRestEnd(nowMs() + current.restSeconds * 1000);
    run(() => logSet(setId, v));
  };

  const skip = (id: string) => {
    setLocalSkipped((l) => [...l, id]);
    run(() => skipExercise(id));
  };

  // One segment per set across the workout: done, current, still to come.
  const segments = visible.flatMap((e) => e.sets.map((s) => ({
    key: s.id,
    state: s.actual !== null ? 'done' : e.status === 'skipped' ? 'skipped' : s === nextSet ? 'current' : 'todo',
  })));

  const isNewBest = current && current.bestEver !== null && value > current.bestEver;
  const unit = current ? t.unit[current.measure] : '';

  return (
    <div className="relative flex min-h-dvh flex-col pb-[calc(76px+env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between px-[18px] pt-4">
        <button type="button" aria-label={r.exit} onClick={() => setSheet('leave')}
          className="flex size-11 items-center justify-center rounded-xl bg-surface hover:bg-raised">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <span className="text-[13px] text-muted">{visible.length > 0 && r.exerciseOf(index + 1, visible.length)}</span>
        <Elapsed startedAt={startedAt} />
      </header>

      <div className="mx-[18px] mt-3.5 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${Math.max(1, segments.length)}, minmax(0, 1fr))` }} aria-hidden>
        {segments.map((s) => (
          <i key={s.key} className={`h-[5px] rounded-[3px] transition-colors duration-500 ${
            s.state === 'done' ? 'bg-ember' : s.state === 'current' ? 'bg-paper' : s.state === 'skipped' ? 'bg-line-3' : 'bg-line-2'}`} />
        ))}
      </div>

      {visible.length === 0 && <p className="px-[18px] pt-6 text-sm text-muted">{t.empty}</p>}

      {current && nextSet ? (
        <>
          <section key={current.id} className="swap-in px-[18px] pt-[22px]">
            <div className="text-xs text-muted">{current.accessory ? r.accessoryTrack(current.track) : r.track(current.track, current.stage)}</div>
            <h1 className="mt-0.5 text-[40px] font-black leading-none">{current.name}</h1>
            {current.standard && <p className="mt-2 text-sm leading-normal text-soft">{current.standard}</p>}
            <details className="group mt-1">
              <summary className="inline-block cursor-pointer list-none text-xs font-bold text-ember-2 hover:text-ember-3">{r.why}</summary>
              <p className="mt-1.5 rounded-xl bg-surface px-3 py-2.5 text-[13px] leading-normal text-soft">
                {current.accessory ? r.whyAccessory : r.whyBody(current.stage)}{current.tips && <> {current.tips}</>}
              </p>
            </details>
          </section>

          <section className="mx-[18px] mt-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${current.sets.length}, minmax(0, 1fr))` }}>
            {current.sets.map((s) => {
              const isCurrent = s === nextSet;
              const isLast = s.number === current.sets.length;
              return (
                <div key={`${s.id}:${s.actual ?? ''}`} className={`rounded-xl p-2.5 text-center transition-colors ${isCurrent ? 'border-2 border-ember' : 'bg-surface'} ${s.actual !== null ? 'fill-in' : ''}`}>
                  <div className={`text-[11px] ${isCurrent ? 'font-bold text-ember-2' : 'text-muted'}`}>
                    {isCurrent && isLast && current.sets.length > 1 ? r.lastSet(s.number) : r.set(s.number)}
                  </div>
                  <div className={`num text-lg ${s.actual === null && !isCurrent ? 'text-muted' : ''}`}>
                    {s.actual !== null ? `${s.actual} ✓` : isCurrent ? value : s.planned}
                  </div>
                </div>
              );
            })}
          </section>

          <section className="mx-[18px] mt-[22px] flex items-center justify-between">
            <StepButton label={r.add} onClick={() => bump(1)}>+</StepButton>
            <div className="text-center">
              <div key={value} className="num bump text-[88px] leading-none" aria-live="polite">{value}</div>
              <div className="mt-1 text-[13px] text-muted">
                {unit} · {current.lastBest !== null ? r.previous(current.lastBest) : r.first}
              </div>
            </div>
            <StepButton label={r.remove} onClick={() => bump(-1)}>−</StepButton>
          </section>

          <div className={`mx-[18px] mt-3.5 flex items-center justify-center gap-1.5 rounded-[10px] bg-gold-bg p-2 text-[13px] font-bold text-gold transition-all duration-300 ${isNewBest ? 'scale-100 opacity-100' : 'invisible scale-90 opacity-0'}`}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="m12 2 3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z" /></svg>
            {r.newBest(value)}
          </div>

          <button type="button" onClick={saveSet}
            className="sweep mx-[18px] mt-3.5 flex h-[60px] items-center justify-center rounded-2xl bg-ember text-lg font-black text-ink">
            {r.save}
          </button>

          <section className="mx-[18px] mt-3 grid grid-cols-3 gap-2">
            <GhostButton onClick={() => skip(current.id)}>{t.skip}</GhostButton>
            <GhostButton onClick={() => setSheet('swap')} disabled={pending}>{t.swap}</GhostButton>
            <GhostButton onClick={() => setSheet('pain')} disabled={pending}>{r.pain}</GhostButton>
          </section>
        </>
      ) : visible.length > 0 && (
        <section className="px-[18px] pt-10 text-center">
          <p className="text-sm text-soft">{t.remaining(0)}</p>
          <button type="button" disabled={pending} onClick={() => run(() => finishWorkout(workoutId))}
            className="mt-4 flex h-[60px] w-full items-center justify-center rounded-2xl bg-ember text-lg font-black text-ink disabled:opacity-60">
            {t.finish}
          </button>
        </section>
      )}

      {current && (
        <RestFooter
          restEnd={restEnd}
          onSkip={() => setRestEnd(null)}
          next={after ? `${after.name} · ${after.sets.length} × ${after.sets[0]?.planned ?? ''}` : r.lastOne}
          restSeconds={current.restSeconds}
          r={r}
        />
      )}

      {sheet === 'swap' && current && (
        <SwapSheet t={t} exercise={current} pending={pending} onClose={() => setSheet(null)}
          onSwap={(reason, id) => run(() => swapExercise(current.id, reason, id), () => setSheet(null))} />
      )}
      {sheet === 'pain' && (
        <PainSheet t={t} areas={areas} pending={pending} onClose={() => setSheet(null)}
          onReport={(area, end) => run(async () => {
            await reportPain(workoutId, area);
            if (end) await finishWorkout(workoutId, 'pain');
          }, () => setSheet(null))} />
      )}
      {sheet === 'leave' && (
        <LeaveSheet t={t} r={r} left={left} pending={pending} onClose={() => setSheet(null)}
          onFinish={(reason) => run(() => finishWorkout(workoutId, reason))} />
      )}
    </div>
  );
}

/** Time since the workout started. Its own component so the tick re-renders only this. */
const Elapsed = memo(function Elapsed({ startedAt }: { startedAt: string | null }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(nowMs());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);
  const secs = startedAt && now ? (now - Date.parse(startedAt)) / 1000 : 0;
  return <span className="num min-w-11 text-end text-sm text-muted" dir="ltr">{now ? clock(secs) : ''}</span>;
});

/** Bottom bar: what comes next, or the rest countdown after a saved set. */
function RestFooter({ restEnd, onSkip, next, restSeconds, r }: {
  restEnd: number | null; onSkip: () => void; next: string; restSeconds: number; r: Dictionary['runner'];
}) {
  const [now, setNow] = useState(nowMs);
  useEffect(() => {
    if (!restEnd) return;
    const tick = () => setNow(nowMs());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 250);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [restEnd]);
  const restLeft = restEnd ? Math.max(0, Math.ceil((restEnd - now) / 1000)) : 0;
  const resting = restLeft > 0;
  const wasResting = useRef(false);
  useEffect(() => {
    // A chime when the countdown reaches zero (not when rest is skipped).
    if (wasResting.current && !resting && restEnd && nowMs() >= restEnd) sounds.rest();
    wasResting.current = resting;
  }, [resting, restEnd]);
  const share = restEnd && restSeconds > 0 ? Math.max(0, Math.min(1, (restEnd - now) / (restSeconds * 1000))) : 0;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-divider bg-ink" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      {resting && (
        <div className="absolute inset-x-0 top-0 h-[3px] ltr:origin-left rtl:origin-right bg-ember transition-transform duration-300 ease-linear" style={{ transform: `scaleX(${share})` }} aria-hidden />
      )}
      <div className="mx-auto flex max-w-[480px] items-center justify-between gap-3 px-[18px] pb-[22px] pt-3.5 text-[13px] text-muted">
        {restLeft > 0 ? (
          <>
            <span className="fade-in flex items-center gap-2 font-bold text-ember-2">
              {r.resting} <span className="num text-lg text-paper" dir="ltr">{clock(restLeft)}</span>
            </span>
            <button type="button" onClick={onSkip} className="min-h-11 rounded-lg px-3 font-bold text-ember-2 hover:text-ember-3">{r.skipRest}</button>
          </>
        ) : (
          <>
            <span className="truncate">{r.next} <b className="text-paper">{next}</b></span>
            <span className="flex-none">{r.restAfter(clock(restSeconds))}</span>
          </>
        )}
      </div>
    </div>
  );
}

function StepButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick}
      className="size-16 rounded-full border border-line-2 bg-surface text-[30px] text-paper transition-transform hover:bg-raised active:scale-95">
      {children}
    </button>
  );
}

function GhostButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className="h-[46px] rounded-xl border border-line-2 text-[13px] text-soft hover:border-line-3 hover:text-paper disabled:opacity-60">
      {children}
    </button>
  );
}

// ── Sheets ───────────────────────────────────────────────────────────────────

export function Sheet({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className="sheet-in w-full max-w-[480px] space-y-4 rounded-t-[20px] border border-line bg-surface p-5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
        onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto h-1 w-10 rounded-full bg-line-2" aria-hidden />
        <h2 className="text-lg font-extrabold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`min-h-10 rounded-[10px] border px-3 text-[13px] ${
        active ? 'border-paper bg-paper font-extrabold text-ink' : 'border-line-2 text-soft hover:border-line-3'}`}>
      {children}
    </button>
  );
}

const primaryBtn = 'h-12 rounded-xl bg-ember text-[15px] font-black text-ink disabled:opacity-50';
const ghostBtn   = 'h-12 rounded-xl border border-line-2 text-sm text-soft hover:border-line-3 disabled:opacity-50';

function SwapSheet({ t, exercise, pending, onClose, onSwap }: {
  t: Dictionary['workout']; exercise: RunnerExercise; pending: boolean; onClose: () => void;
  onSwap: (reason: SwapReason, exerciseId: string) => void;
}) {
  const [reason, setReason] = useState<SwapReason>('no_equipment');
  // "Too hard" only offers easier stages; other reasons allow the same stage.
  const options = useMemo(
    () => exercise.alternatives.filter((a) => reason !== 'too_hard' || exercise.stage === null || a.stage === null || a.stage < exercise.stage),
    [exercise, reason],
  );
  const [choice, setChoice] = useState<string | null>(null);
  const picked = options.find((o) => o.exerciseId === choice) ?? options[0] ?? null;

  return (
    <Sheet title={t.swapTitle} onClose={onClose}>
      <p className="text-xs text-muted">{t.swapWhy}</p>
      <div className="flex flex-wrap gap-2">
        {(['no_equipment', 'too_hard', 'uncomfortable'] as const).map((x) => (
          <Chip key={x} active={reason === x} onClick={() => setReason(x)}>{t.swapReasons[x]}</Chip>
        ))}
      </div>
      <p className="text-xs text-muted">{exercise.accessory ? t.accessoryAlternatives : t.alternatives}</p>
      {options.length === 0 ? (
        <p className="text-sm text-soft">{t.noAlternatives}</p>
      ) : (
        <div className="space-y-2">
          {options.map((o) => (
            <button key={o.exerciseId} type="button" onClick={() => setChoice(o.exerciseId)}
              className={`flex min-h-12 w-full items-center justify-between rounded-xl border px-3.5 text-sm ${
                picked?.exerciseId === o.exerciseId ? 'border-ember bg-ember-bg text-paper' : 'border-line-2 text-soft'}`}>
              <span>{o.name}</span>
              {o.stage !== null && <span className="text-xs text-muted">{t.stage(o.stage)}</span>}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onClose} className={ghostBtn}>{t.cancel}</button>
        <button type="button" disabled={!picked || pending} onClick={() => picked && onSwap(reason, picked.exerciseId)} className={primaryBtn}>
          {t.doSwap}
        </button>
      </div>
    </Sheet>
  );
}

function PainSheet({ t, areas, pending, onClose, onReport }: {
  t: Dictionary['workout']; areas: Record<string, string>; pending: boolean; onClose: () => void;
  onReport: (area: BodyArea, endWorkout: boolean) => void;
}) {
  const [area, setArea] = useState<BodyArea | null>(null);
  return (
    <Sheet title={t.painTitle} onClose={onClose}>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(areas) as BodyArea[]).map((a) => (
          <Chip key={a} active={area === a} onClick={() => setArea(a)}>{areas[a]}</Chip>
        ))}
      </div>
      {area && (
        <p className="rounded-xl border border-frozen-line/40 bg-frozen/40 p-3 text-xs leading-normal text-frozen-line">{t.painNote(areas[area])}</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={!area || pending} onClick={() => area && onReport(area, true)} className={ghostBtn}>{t.endToday}</button>
        <button type="button" disabled={!area || pending} onClick={() => area && onReport(area, false)} className={primaryBtn}>{t.continueWithout}</button>
      </div>
    </Sheet>
  );
}

function LeaveSheet({ t, r, left, pending, onClose, onFinish }: {
  t: Dictionary['workout']; r: Dictionary['runner']; left: number; pending: boolean; onClose: () => void;
  onFinish: (reason?: EndReason) => void;
}) {
  const [reason, setReason] = useState<EndReason | undefined>(undefined);
  return (
    <Sheet title={r.leaveTitle} onClose={onClose}>
      <p className="text-sm leading-normal text-soft">{r.leaveBody}</p>
      {left > 0 && (
        <>
          <p className="text-xs text-muted">{t.remaining(left)} · {t.notHard}</p>
          <div className="flex flex-wrap gap-2">
            {(['out_of_time', 'tired', 'other'] as const).map((x) => (
              <Chip key={x} active={reason === x} onClick={() => setReason(reason === x ? undefined : x)}>{t.endReasons[x]}</Chip>
            ))}
          </div>
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Link href="/today" className={`${ghostBtn} flex items-center justify-center`}>{r.keepOpen}</Link>
        <button type="button" disabled={pending} onClick={() => onFinish(reason)} className={primaryBtn}>{r.endNow}</button>
      </div>
    </Sheet>
  );
}
