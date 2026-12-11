'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import Avatar from '@/components/avatar/Avatar';
import ExerciseDemo from '@/components/exercise/ExerciseDemo';
import type { AvatarLook } from '@/lib/avatar';
import { demoFor } from '@/lib/exercises/demos';
import { workoutLevels } from '@/lib/exercises/library';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { MUSCLES, type Muscle } from '@/lib/training/muscles';
import type { RunnerExercise } from '@/app/workout/[id]/WorkoutRunner';

/**
 * Before the workout: the body map of what works today, every exercise with
 * its own moving figure, and today's mission. Tapping an exercise opens its
 * full guide.
 */
export default function Brief({ exercises, d, look, onStart, onLearn }: {
  exercises: RunnerExercise[]; d: Dictionary; look: AvatarLook; onStart: () => void; onLearn: (id: string) => void;
}) {
  const b = d.flow.brief;
  const levels = useMemo(() => workoutLevels(exercises.map((e) => e.guide)), [exercises]);
  const lit = MUSCLES.filter((m) => (levels[m] ?? 0) >= 2);
  const primaries = [...new Set(exercises.flatMap((e) => e.guide.primary))] as Muscle[];
  const minutes = Math.max(10, Math.round(exercises.reduce((s, e) => s + e.sets.length * (40 + e.restSeconds), 0) / 60 / 5) * 5);
  const main = exercises.find((e) => !e.accessory) ?? exercises[0];
  const unitOf = (e: RunnerExercise) => d.workout.unit[e.measure];

  const mission = main && main.bestEver !== null
    ? b.missionBest(main.bestEver + 1, main.name, unitOf(main))
    : b.missionFirst;

  return (
    <>
    <div className="screen-in flex min-h-dvh flex-col pb-[calc(96px+env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between px-[18px] pt-4">
        <Link href="/today" aria-label={d.runner.exit} className="flex size-11 items-center justify-center rounded-xl bg-surface">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className="rtl:rotate-180"><path d="m15 6-6 6 6 6" /></svg>
        </Link>
        <span className="text-sm font-extrabold">{b.title}</span>
        <span className="num min-w-11 text-end text-sm text-muted">{b.minutes(minutes)}</span>
      </header>

      <section className="fade-up px-[18px] pt-4">
        <h1 className="text-[32px] font-black leading-tight">{b.headline(lit.length)}</h1>
        <p className="mt-1 text-sm text-muted">{b.sub(exercises.length)}</p>
      </section>

      <section className="fade-up mx-[18px] mt-4 flex items-center justify-center gap-6 rounded-[24px] bg-[#141518] px-3 pb-3 pt-4" style={{ animationDelay: '.06s' }}>
        <div className="w-[92px] text-center">
          <Avatar view="front" look={look} levels={levels} pulse={primaries} label={b.front} />
          <div className="mt-1 text-[11px] text-muted">{b.front}</div>
        </div>
        <div className="w-[92px] text-center">
          <Avatar view="back" look={look} levels={levels} pulse={primaries} label={b.back} />
          <div className="mt-1 text-[11px] text-muted">{b.back}</div>
        </div>
        <div className="flex flex-col gap-1.5 text-xs">
          <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-[#FF8A3D]" />{b.primary}</span>
          <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-[3px] bg-[#9A4818]" />{b.secondary}</span>
        </div>
      </section>

      <section className="mx-[18px] mt-4 flex flex-col gap-2.5">
        {exercises.map((e, i) => (
          <button key={e.id} type="button" onClick={() => onLearn(e.id)}
            className="fade-up flex items-center gap-3 rounded-[20px] border border-line bg-surface p-2.5 text-start transition-transform active:scale-[.98]"
            style={{ animationDelay: `${0.1 + i * 0.05}s` }}>
            <div className="size-[68px] flex-none overflow-hidden rounded-2xl bg-[#131417]">
              <ExerciseDemo demo={demoFor(e.exerciseId, { primary: e.primaryDb, measure: e.measure })} label={e.name} size="sm" className="size-[68px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[16px] font-extrabold">{e.name}</div>
              <div className="num mt-0.5 text-xs text-muted">{b.setsLine(e.sets.length, e.sets[0]?.planned ?? 0, unitOf(e))}</div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {e.guide.muscles.filter((m) => m.role === 'primary').slice(0, 2).map((m) => (
                  <span key={m.m} className="rounded-md bg-ember-bg px-1.5 py-0.5 text-[11px] font-bold text-[#FF9A5C]">{m.name}</span>
                ))}
              </div>
            </div>
            <span className="num self-start pe-1 pt-1 text-xs text-line-3">{String(i + 1).padStart(2, '0')}</span>
          </button>
        ))}
      </section>

      <section className="fade-up mx-[18px] mt-4 flex items-center gap-3 rounded-[20px] border border-gold-line bg-gold-bg p-3.5" style={{ animationDelay: '.3s' }}>
        <span className="pop flex size-9 flex-none items-center justify-center rounded-full bg-gold text-gold-ink">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="m12 2 3 6.5 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21l1.4-7L2 9.3l7-.8z" /></svg>
        </span>
        <div>
          <div className="text-[11px] font-bold text-gold-soft">{b.mission}</div>
          <div className="text-sm font-bold text-gold-2">{mission}</div>
        </div>
      </section>
    </div>

      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-ink via-ink to-transparent pt-6" style={{ paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))' }}>
        <div className="mx-auto max-w-[480px] px-[18px]">
          <button type="button" onClick={onStart} className="sweep flex h-[58px] w-full items-center justify-center rounded-[18px] bg-ember text-lg font-black text-ink">{b.start}</button>
        </div>
      </div>
    </>
  );
}
