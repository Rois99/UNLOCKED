'use client';

import { memo, useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { BodyArea, EndReason, ExerciseRole, ExerciseStatus, MeasureType, SwapReason } from '@/types';
import { dictionaries, type Dictionary, type Locale } from '@/lib/i18n/dictionaries';
import { clock, nowMs } from '@/lib/time';
import { sounds, unlockAudio } from '@/lib/sound';
import { cancelWorkout, finishWorkout, logSet, reportPain, skipExercise, swapExercise } from '../actions';
import type { AvatarLook } from '@/lib/avatar';
import { demoFor } from '@/lib/exercises/demos';
import type { ExerciseGuide } from '@/lib/exercises/library';
import ExerciseGuideView from '@/components/exercise/ExerciseGuideView';
import SetStage from '@/components/workout/SetStage';
import { feedback } from '@/lib/exercises/feedback';
import Brief from '@/components/workout/Brief';
import { AboutSheet, NextUp, Rest, SetDone, type Saved } from '@/components/workout/Interludes';
import Tabata from '@/components/workout/Tabata';
import { nextOfPair } from '@/lib/training/supersets';
import { TABATA } from '@/lib/training/styles';
import { stepWeight } from '@/lib/training/loads';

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
  /** main / accessory from the skill goals, extra from the general goal, tabata = a 20/10 block. */
  role:         ExerciseRole;
  /** Done with a weight in kg; perHand for a pair of dumbbells. */
  loaded:       boolean;
  weightStep:   number;
  perHand:      boolean;
  /** The dumbbells or kettlebells the user owns (kg); empty = any weight by the step. */
  owned:        number[];
  minWeight:    number;
  status:       ExerciseStatus;
  restSeconds:  number;
  sets:         { id: string; number: number; planned: number; actual: number | null; plannedWeight: number | null; actualWeight: number | null }[];
  lastBest:     number | null;   // best set last time
  bestEver:     number | null;   // best set in any earlier workout
  alternatives: { exerciseId: string; name: string; stage: number | null }[];
  exerciseId:   string;
  primaryDb:    string | null;
  guide:        ExerciseGuide;
  why:          string;
  /** Supersets: the other exercise of this one's pair (row id). */
  partner?:     string | null;
};

interface Props {
  workoutId: string;
  startedAt: string | null;
  exercises: RunnerExercise[];
  locale:    Locale;
  areas:     Record<string, string>;
  look:      AvatarLook;
}

type Sheet = null | 'swap' | 'pain' | 'leave' | 'about';
type Screen = 'brief' | 'set' | 'done' | 'rest' | 'next';

/**
 * The workout, as a flow of screens from the design: a briefing, then for
 * every set the active set (a moving demo at the right tempo, the muscles
 * lighting up, a stepper pre-filled with the plan), a set-complete moment,
 * a guided rest and, between exercises, a transition to the next one.
 * Saves are optimistic: the screen moves on at once and the server confirms
 * in the background.
 */
export default function WorkoutRunner({ workoutId, startedAt, exercises, locale, areas, look }: Props) {
  const d = dictionaries[locale];
  const t = d.workout, r = d.runner, f = d.flow;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [learn, setLearn] = useState<string | null>(null);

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
  // Supersets: inside a pair, the exercise with fewer sets logged goes next.
  const first = visible.find((e) => e.status === 'pending') ?? null;
  const mate = first?.partner ? visible.find((e) => e.id === first.partner && e.status === 'pending') ?? null : null;
  const count = (e: typeof first) => ({ id: e!.id, done: e!.sets.filter((s) => s.actual !== null).length, left: e!.sets.filter((s) => s.actual === null).length });
  const current = first && mate ? (nextOfPair(count(first), count(mate)) === mate.id ? mate : first) : first;
  const index   = current ? visible.indexOf(current) : visible.length - 1;
  const nextSet = current?.sets.find((s) => s.actual === null) ?? null;
  const left    = visible.filter((e) => e.status === 'pending').length;
  // Ending now keeps the workout only from half the planned sets (the server applies the same rule).
  const setsDone = merged.reduce((n, e) => n + e.sets.filter((x) => x.actual !== null).length, 0);
  const setsPlanned = merged.reduce((n, e) => n + (e.status === 'skipped' || e.status === 'swapped' ? e.sets.filter((x) => x.actual !== null).length : e.sets.length), 0);
  const keepsIfEnded = left === 0 || setsDone * 2 >= setsPlanned;
  const after   = current ? visible.slice(index + 1).find((e) => e.status === 'pending') ?? null : null;

  // The briefing opens a workout nobody has logged a set in yet, once.
  const fresh = exercises.every((e) => e.sets.every((s) => s.actual === null));
  const [screen, setScreen] = useState<Screen>(fresh ? 'brief' : 'set');
  const [saved, setSaved] = useState<Saved | null>(null);
  const [rest, setRest] = useState<{ endsAt: number; total: number } | null>(null);
  const [prevDone, setPrevDone] = useState<RunnerExercise | null>(null);
  useEffect(() => {
    if (screen === 'brief' && sessionStorage.getItem(`unlocked:brief:${workoutId}`)) setScreen('set');
  }, [screen, workoutId]);
  useEffect(() => { window.scrollTo(0, 0); }, [screen]);

  const [edits, setEdits] = useState<Record<string, number>>({});
  const value = nextSet ? (edits[nextSet.id] ?? nextSet.planned) : 0;

  // Weighted sets: the plan's kg, or what the previous set of this exercise used.
  const [weightEdits, setWeightEdits] = useState<Record<string, number>>({});
  const [localWeight, setLocalWeight] = useState<Record<string, number>>({});
  const prevWeight = current && nextSet
    ? [...current.sets].reverse().find((s) => s.number < nextSet.number && (localWeight[s.id] ?? s.actualWeight) != null)
    : undefined;
  const weight = current?.loaded && nextSet
    ? weightEdits[nextSet.id] ?? (prevWeight ? (localWeight[prevWeight.id] ?? prevWeight.actualWeight)! : nextSet.plannedWeight ?? 0)
    : null;
  const bumpWeight = (dir: 1 | -1) => {
    if (!nextSet || weight === null || !current) return;
    unlockAudio();
    if (dir > 0) sounds.up(); else sounds.down();
    const next = Math.min(500, stepWeight(weight, dir, current.owned, current.weightStep, current.minWeight));
    setWeightEdits({ ...weightEdits, [nextSet.id]: next });
  };
  const bump = (delta: number) => {
    if (!nextSet) return;
    unlockAudio();
    if (delta > 0) sounds.up(); else sounds.down();
    setEdits({ ...edits, [nextSet.id]: Math.max(0, Math.min(999, value + delta)) });
  };

  const run = (fn: () => Promise<unknown>, done?: () => void) =>
    startTransition(async () => {
      await fn();
      done?.();
      router.refresh();
    });

  const saveSet = () => {
    if (!current || !nextSet) return;
    const isLastSetOfExercise = current.sets.filter((s) => s.actual === null).length === 1;
    const finishes = isLastSetOfExercise && left === 1;
    const setId = nextSet.id, v = value, w = weight;
    unlockAudio();
    setLocalActual((m) => ({ ...m, [setId]: v }));
    if (w !== null) setLocalWeight((m) => ({ ...m, [setId]: w }));
    setSaved({
      exercise: current, value: v, setNumber: nextSet.number, finishes,
      values: current.sets.map((s) => (s.id === setId ? v : s.actual)).filter((x): x is number => x !== null),
    });
    setScreen('done');
    run(() => logSet(setId, v, w));
  };

  /** A finished Tabata block: every round counts as a set of its work seconds; then the break or the end. */
  const tabataDone = (roundsDone: number) => {
    if (!current) return;
    const open = current.sets.filter((s) => s.actual === null).slice(0, roundsDone);
    const finishes = left === 1;
    setLocalActual((m) => ({ ...m, ...Object.fromEntries(open.map((s) => [s.id, TABATA.work])) }));
    setSaved({ exercise: current, value: TABATA.work, setNumber: current.sets.length, finishes, values: current.sets.map(() => TABATA.work) });
    run(async () => {
      for (const s of open) await logSet(s.id, TABATA.work);
      if (finishes) await finishWorkout(workoutId);
    });
    if (!finishes) { setRest({ endsAt: nowMs() + TABATA.betweenBlocks * 1000, total: TABATA.betweenBlocks }); setScreen('rest'); }
  };

  /** After the set-complete moment: finish, rest, or move on. */
  const afterDone = useCallback(() => {
    if (!saved) return;
    if (saved.finishes) { run(() => finishWorkout(workoutId)); return; }
    // Supersets: straight to the partner after the first of the pair; after
    // the second, one rest (the longer of the two).
    const mateEx = saved.exercise.partner ? merged.find((e) => e.id === saved.exercise.partner) : undefined;
    const mateLeft = mateEx && mateEx.status === 'pending' ? mateEx.sets.filter((s) => s.actual === null).length : 0;
    const mineDone = saved.exercise.sets.filter((s) => s.actual !== null).length + 1;
    const mateDone = mateEx ? mateEx.sets.filter((s) => s.actual !== null).length : 0;
    if (mateEx && mateLeft > 0 && mateDone < mineDone) { setPrevDone(saved.exercise); setScreen('next'); return; }
    const secs = mateEx && mateLeft > 0 ? Math.max(saved.exercise.restSeconds, mateEx.restSeconds) : saved.exercise.restSeconds;
    if (secs > 0) { setRest({ endsAt: nowMs() + secs * 1000, total: secs }); setScreen('rest'); }
    else goOn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, workoutId]);

  /** Out of rest: back to the same exercise, or the transition to the next one. */
  const goOn = useCallback(() => {
    setRest(null);
    // Back to the other half of a superset after the rest: no transition screen.
    if (saved && current && current.id !== saved.exercise.id && current.id !== saved.exercise.partner) { setPrevDone(saved.exercise); setScreen('next'); }
    else setScreen('set');
  }, [saved, current]);

  const skip = (id: string) => {
    sounds.back();
    setLocalSkipped((l) => [...l, id]);
    setPrevDone(null);
    run(() => skipExercise(id));
  };

  const startWorkout = () => {
    sessionStorage.setItem(`unlocked:brief:${workoutId}`, '1');
    unlockAudio();
    sounds.go();
    setScreen('set');
  };

  // One segment per set across the workout: done, current, still to come.
  const segments = visible.flatMap((e) => e.sets.map((s) => ({
    key: s.id,
    state: s.actual !== null ? 'done' : e.status === 'skipped' ? 'skipped' : s === nextSet ? 'current' : 'todo',
  })));

  const learnEx = learn ? visible.find((e) => e.id === learn) ?? null : null;
  const overlays = (
    <>
      {sheet === 'about' && current && (
        <AboutSheet e={current} d={d} look={look} onClose={() => setSheet(null)} onFull={() => { setSheet(null); setLearn(current.id); }} />
      )}
      {learnEx && (
        <div className="screen-in fixed inset-0 z-[70] overflow-y-auto bg-ink">
          <div className="mx-auto max-w-[480px]">
            <ExerciseGuideView
              name={learnEx.name} guide={learnEx.guide} demo={demoFor(learnEx.exerciseId, { primary: learnEx.primaryDb, measure: learnEx.measure })}
              locale={locale} d={d} look={look} track={learnEx.track} why={learnEx.why}
              onBack={() => setLearn(null)} backLabel={screen === 'brief' ? f.library.back : f.learn.back} doneLabel={screen === 'brief' ? f.library.back : undefined}
            />
          </div>
        </div>
      )}
      {sheet === 'swap' && current && (
        <SwapSheet t={t} exercise={current} pending={pending} onClose={() => setSheet(null)}
          onSwap={(reason, id) => run(() => swapExercise(current.id, reason, id), () => setSheet(null))} />
      )}
      {sheet === 'pain' && (
        <PainSheet t={t} areas={areas} pending={pending} onClose={() => setSheet(null)}
          onReport={(area, end) => { sounds.soft(); run(async () => {
            await reportPain(workoutId, area);
            if (end) await finishWorkout(workoutId, 'pain');
          }, () => setSheet(null)); }} />
      )}
      {sheet === 'leave' && (
        <LeaveSheet t={t} r={r} left={left} keeps={keepsIfEnded} done={setsDone} planned={setsPlanned} pending={pending} onClose={() => setSheet(null)}
          onCancel={() => run(() => cancelWorkout(workoutId))}
          onFinish={(reason) => run(() => finishWorkout(workoutId, reason))} />
      )}
    </>
  );

  if (screen === 'brief' && visible.length > 0) {
    return <>{<Brief exercises={visible} d={d} look={look} onStart={startWorkout} onLearn={setLearn} />}{overlays}</>;
  }

  if (screen === 'done' && saved) {
    const label = saved.finishes ? t.finish
      : saved.exercise.restSeconds > 0 ? f.done.toRest(clock(saved.exercise.restSeconds)) : f.done.toNext;
    return <><SetDone key={`${saved.exercise.id}:${saved.setNumber}`} saved={saved} d={d} onNext={afterDone} nextLabel={label} />{overlays}</>;
  }

  if (screen === 'rest' && rest && saved) {
    return (
      <>
        <Rest after={saved.exercise} next={current} nextSetNumber={nextSet?.number ?? 1} endsAt={rest.endsAt} total={rest.total}
          locale={locale} d={d} onDone={goOn} onExit={() => setSheet('leave')}
          onAdd={() => setRest({ endsAt: rest.endsAt + 30_000, total: Math.max(rest.total, Math.ceil((rest.endsAt + 30_000 - nowMs()) / 1000)) })} />
        {overlays}
      </>
    );
  }

  if (screen === 'next' && current) {
    const exSegments = visible.map((e) => (e.status === 'done' || e.status === 'skipped' ? 'done' : e === current ? 'current' : 'todo') as 'done' | 'current' | 'todo');
    return (
      <>
        <NextUp prev={prevDone} next={current} index={index} count={visible.length} segments={exSegments}
          superset={Boolean(prevDone && prevDone.partner === current.id && prevDone.status !== 'done')}
          locale={locale} d={d} onGo={() => setScreen('set')} onExit={() => setSheet('leave')} />
        {overlays}
      </>
    );
  }

  if (screen === 'set' && current && nextSet && current.role === 'tabata') {
    const blocks = visible.filter((e) => e.role === 'tabata');
    return (
      <>
        <Tabata key={current.id} name={current.name} demo={demoFor(current.exerciseId, { primary: current.primaryDb, measure: current.measure })}
          rounds={current.sets.filter((s) => s.actual === null).length} work={TABATA.work} rest={current.restSeconds || TABATA.rest}
          index={blocks.indexOf(current) + 1} count={blocks.length} d={d}
          onDone={tabataDone} onSkip={() => skip(current.id)} onExit={() => setSheet('leave')} />
        {overlays}
      </>
    );
  }

  const unit = current ? t.unit[current.measure] : '';
  const isLastSet = current && nextSet && nextSet.number === current.sets.length && current.sets.length > 1;
  const fb = current ? feedback(value, current.lastBest, current.bestEver, f.set) : null;
  const demo = current ? demoFor(current.exerciseId, { primary: current.primaryDb, measure: current.measure }) : null;

  return (
    <div className="relative flex min-h-dvh flex-col pb-[calc(70px+env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between px-[18px] pt-4">
        <button type="button" aria-label={r.exit} onClick={() => setSheet('leave')}
          className="flex size-11 items-center justify-center rounded-xl bg-surface hover:bg-raised">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
        <div className="min-w-0 text-center">
          {current && nextSet ? (
            <>
              <div className="truncate text-base font-black">{current.name}</div>
              <div className="text-xs text-muted">{f.set.setOf(nextSet.number, current.sets.length)}{isLastSet ? ` · ${f.set.last}` : ''}</div>
            </>
          ) : <span className="text-[13px] text-muted">{visible.length > 0 && r.exerciseOf(index + 1, visible.length)}</span>}
        </div>
        <Elapsed startedAt={startedAt} />
      </header>

      <div className="mx-[18px] mt-3 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${Math.max(1, segments.length)}, minmax(0, 1fr))` }} aria-hidden>
        {segments.map((s) => (
          <i key={s.key} className={`h-[5px] rounded-[3px] transition-colors duration-500 ${
            s.state === 'done' ? 'bg-ember' : s.state === 'current' ? 'tick bg-paper' : s.state === 'skipped' ? 'bg-line-3' : 'bg-line-2'}`} />
        ))}
      </div>

      {visible.length === 0 && <p className="px-[18px] pt-6 text-sm text-muted">{t.empty}</p>}

      {current && nextSet && demo ? (
        <div key={current.id} className="swap-in">
          <SetStage key={nextSet.id} target={nextSet.planned} seconds={current.measure.startsWith('seconds')} demo={demo} name={current.name} chips={current.guide.muscles.filter((m) => m.role === 'primary').map((m) => m.name)} locale={locale} d={d} />

          <button type="button" onClick={() => setSheet('about')}
            className="mx-[18px] mt-2.5 flex h-[54px] w-[calc(100%-36px)] items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 text-start">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FF8A3D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 6c-2-1.5-5-2-8-1.5v14c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-14c-3-.5-6 0-8 1.5zM12 6v14" /></svg>
            <span className="flex-1"><span className="block text-sm font-extrabold">{f.set.about}</span><span className="block text-xs text-muted">{f.set.aboutSub}</span></span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9A9893" strokeWidth="2" strokeLinecap="round" aria-hidden className="ltr:rotate-180"><path d="m15 6-6 6 6 6" /></svg>
          </button>

          <section className="mx-[18px] mt-3.5 flex items-center justify-between">
            <StepButton label={r.remove} onClick={() => bump(-1)}>−</StepButton>
            <div className="text-center">
              <div key={value} className={`num text-[84px] leading-none ${fb?.tone === 'gold' ? 'gold-pop text-gold' : 'bump'}`} aria-live="polite">{value}</div>
              <div className="mt-1 text-[13px] text-muted">
                {unit} · {current.lastBest !== null ? r.previous(current.lastBest) : r.first}
              </div>
            </div>
            <StepButton label={r.add} onClick={() => bump(1)} primary>+</StepButton>
          </section>

          {weight !== null && (
            <section className="mx-[18px] mt-3 flex items-center justify-between rounded-2xl border border-line bg-surface px-2 py-1.5">
              <button type="button" aria-label={d.styles.runner.lighter} onClick={() => bumpWeight(-1)}
                className="size-11 rounded-full border border-line-2 text-xl hover:bg-raised active:scale-90">−</button>
              <div className="text-center">
                <div className="text-[11px] text-muted">{d.styles.runner.weight}</div>
                <div key={weight} className="bump num text-[30px] leading-none" dir="ltr">{weight}</div>
                <div className="text-[11px] text-muted">{current.perHand ? d.styles.runner.perHand : d.styles.runner.kg}</div>
              </div>
              <button type="button" aria-label={d.styles.runner.heavier} onClick={() => bumpWeight(1)}
                className="size-11 rounded-full border border-ember-line bg-ember-bg text-xl text-ember-2 active:scale-90">+</button>
            </section>
          )}

          {fb && (
            <div key={fb.text} className={`fade-in mx-[18px] mt-2.5 flex h-9 items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold ${
              fb.tone === 'gold' ? 'border border-gold-line bg-gold-bg text-gold' : fb.tone === 'ember' ? 'bg-ember-bg text-[#FF9A5C]' : 'bg-surface text-soft'}`}>
              {fb.tone === 'gold' && <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="m12 2 3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z" /></svg>}
              {fb.text}
            </div>
          )}

          <button type="button" onClick={saveSet}
            className="sweep mx-[18px] mt-3 flex h-[58px] w-[calc(100%-36px)] items-center justify-center rounded-[18px] bg-ember text-lg font-black text-ink">
            {f.set.finish}
          </button>

          <section className="mx-[18px] mt-3 grid grid-cols-3 gap-2">
            <GhostButton onClick={() => skip(current.id)}>{t.skip}</GhostButton>
            <GhostButton onClick={() => setSheet('swap')} disabled={pending}>{t.swap}</GhostButton>
            <GhostButton onClick={() => setSheet('pain')} disabled={pending}>{r.pain}</GhostButton>
          </section>
        </div>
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
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-divider bg-ink" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
          <div className="mx-auto flex max-w-[480px] items-center justify-between gap-3 px-[18px] pb-5 pt-3.5 text-[13px] text-muted">
            <span className="truncate">{f.set.nextLine} <b className="text-paper">{after && nextSet?.number === current.sets.length ? `${after.name} · ${after.sets.length} × ${after.sets[0]?.planned ?? ''}` : nextSet && nextSet.number < current.sets.length ? `${current.name} · ${f.set.setOf(nextSet.number + 1, current.sets.length)}` : r.lastOne}</b></span>
            <span className="flex-none">{f.set.restAfter(clock(current.restSeconds))}</span>
          </div>
        </div>
      )}

      {overlays}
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

function StepButton({ label, onClick, children, primary }: { label: string; onClick: () => void; children: React.ReactNode; primary?: boolean }) {
  return (
    <button type="button" aria-label={label} onClick={onClick}
      className={`size-[60px] rounded-full text-[28px] transition-transform active:scale-90 ${primary ? 'bg-ember font-bold text-ink' : 'border border-line-2 bg-surface text-paper hover:bg-raised'}`}>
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
  useEffect(() => { sounds.open(); }, []);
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
    <button type="button" onClick={onClick} aria-pressed={active} data-sound="select"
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

function LeaveSheet({ t, r, left, keeps, done, planned, pending, onClose, onFinish, onCancel }: {
  t: Dictionary['workout']; r: Dictionary['runner']; left: number; keeps: boolean; done: number; planned: number; pending: boolean; onClose: () => void;
  onFinish: (reason?: EndReason) => void; onCancel: () => void;
}) {
  const [reason, setReason] = useState<EndReason | undefined>(undefined);
  return (
    <Sheet title={r.leaveTitle} onClose={onClose}>
      <p className="text-sm leading-normal text-soft">{keeps ? r.leaveBody : r.leaveBodyLost(done, planned)}</p>
      {left > 0 && keeps && (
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
        {keeps
          ? <button type="button" disabled={pending} onClick={() => onFinish(reason)} className={primaryBtn}>{r.endNow}</button>
          : <button type="button" disabled={pending} onClick={onCancel} className={primaryBtn}>{r.cancelWorkout}</button>}
      </div>
      {keeps && done < planned && (
        <button type="button" disabled={pending} onClick={onCancel} className="w-full py-2 text-[13px] font-bold text-muted underline-offset-2 hover:underline">{r.cancelWorkout}</button>
      )}
    </Sheet>
  );
}
