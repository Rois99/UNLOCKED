'use client';

import { useMemo, useState } from 'react';
import Avatar from '@/components/avatar/Avatar';
import type { AvatarLook } from '@/lib/avatar';
import { blend } from '@/lib/exercises/figure';
import type { Demo } from '@/lib/exercises/demos';
import { stillPose } from '@/lib/exercises/timeline';
import type { ExerciseGuide } from '@/lib/exercises/library';
import { CUE_WORDS } from '@/lib/exercises/muscles';
import type { Dictionary, Locale } from '@/lib/i18n/dictionaries';
import ExerciseDemo from './ExerciseDemo';

const ROLE_COLOR: Record<string, string> = { primary: '#FF6B1A', secondary: '#8A4318', stabilizer: '#5C4A22' };
const ROLE_TEXT: Record<string, string> = { primary: 'text-[#FF9A5C]', secondary: 'text-soft', stabilizer: 'text-gold-soft' };

export function cueWords(locale: Locale): Record<string, string> {
  return Object.fromEntries(Object.entries(CUE_WORDS).map(([k, v]) => [k, v[locale]]));
}

/** Four drawn poses for the four steps: start, on the way, the hard point, and the return (or other side). */
export function stepPoses(d: Demo) {
  const start = d.poses[d.phases[d.phases.length - 1].to];
  const peak = stillPose(d);
  const firstMove = d.phases.find((p) => p.to !== d.phases[d.phases.length - 1].to);
  const towards = firstMove ? d.poses[firstMove.to] : peak;
  const third = d.phases.some((p) => p.to === 2) && d.poses[2] ? d.poses[2] : blend(peak, start, 0.55);
  return [start, blend(start, towards, 0.5), peak, third];
}

/**
 * The full "about the exercise" page: demo, muscle map, every muscle and its
 * role, the steps with drawn poses, mistakes that open on tap, tempo and
 * breathing, and why it is in the plan.
 */
export default function ExerciseGuideView({
  name, guide, demo, locale, d, look, track, why, onBack, backLabel, doneLabel,
}: {
  name: string; guide: ExerciseGuide; demo: Demo; locale: Locale; d: Dictionary; look?: AvatarLook;
  track?: string; why?: string; onBack?: () => void; backLabel?: string; doneLabel?: string;
}) {
  const t = d.flow.learn, roles = d.flow.sheet.roles;
  const [open, setOpen] = useState(0);
  const cues = useMemo(() => cueWords(locale), [locale]);
  const poses = useMemo(() => stepPoses(demo), [demo]);
  const work = demo.phases.filter((p) => p.cue !== 'breathe');
  const pulse = guide.primary;

  return (
    <div className="pb-8">
      {onBack && (
        <header className="flex items-center justify-between px-[18px] pt-4">
          <button type="button" onClick={onBack} className="flex h-11 items-center gap-1.5 rounded-xl bg-surface pe-3 ps-2 text-[13px] font-bold">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className="rtl:rotate-180"><path d="m15 6-6 6 6 6" /></svg>
            {backLabel ?? t.back}
          </button>
          {track && <span className="text-xs text-muted">{track}</span>}
        </header>
      )}

      <section className="fade-up px-[18px] pt-4">
        <h1 className="text-[42px] font-black leading-none">{name}</h1>
        <p className="mt-2 text-[15px] leading-normal text-soft">{guide.intro}</p>
      </section>

      <section className="fade-up relative mx-[18px] mt-4 h-[250px] overflow-hidden rounded-[26px] border border-divider bg-[#131417]" style={{ animationDelay: '.08s' }}>
        <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(circle at 50% 40%, rgba(255,107,26,.14), rgba(255,107,26,0) 62%)' }} />
        <ExerciseDemo demo={demo} label={name} cues={cues} size="lg" className="mx-auto h-[250px] w-[250px]" />
      </section>

      <h2 className="mx-[18px] mt-7 text-xl font-black">{t.muscles}</h2>
      <section className="mx-[18px] mt-3.5 flex justify-center gap-7 rounded-[22px] bg-[#141518] pb-2.5 pt-4">
        <div className="w-[104px] text-center">
          <Avatar view="front" look={look} levels={guide.levels} pulse={pulse} label={t.front} />
          <div className="mt-1.5 text-xs text-muted">{t.front}</div>
        </div>
        <div className="w-[104px] text-center">
          <Avatar view="back" look={look} levels={guide.levels} pulse={pulse} label={t.back2} />
          <div className="mt-1.5 text-xs text-muted">{t.back2}</div>
        </div>
      </section>
      <section className="mx-[18px] mt-1.5">
        {guide.muscles.map((m) => (
          <div key={m.m + m.role} className="flex items-start gap-3 border-b border-[#1E1F23] py-3">
            <i className="mt-1 size-3 flex-none rounded" style={{ background: ROLE_COLOR[m.role] }} />
            <div className="flex-1">
              <div className="flex flex-wrap items-baseline gap-x-1.5"><span className="text-[15px] font-extrabold">{m.name}</span><span className="text-xs text-[#77757F]" dir="ltr">{m.latin}</span></div>
              <div className="mt-0.5 text-[13px] leading-snug text-soft">{m.job}</div>
            </div>
            <span className={`text-[11px] font-bold ${ROLE_TEXT[m.role]}`}>{roles[m.role]}</span>
          </div>
        ))}
      </section>

      <h2 className="mx-[18px] mt-7 text-xl font-black">{t.steps}</h2>
      <section className="mx-[18px] mt-3.5 flex flex-col gap-3">
        {guide.steps.map((s, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="relative size-[84px] flex-none overflow-hidden rounded-2xl bg-[#131417]">
              <ExerciseDemo demo={demo} label="" still={poses[i]} size="sm" className="size-[84px]" />
              <span className="absolute start-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-ember-bg text-[11px] font-extrabold text-ember-2">{i + 1}</span>
            </div>
            <p className="text-sm leading-snug text-soft">{s}</p>
          </div>
        ))}
      </section>

      <h2 className="mx-[18px] mt-7 text-xl font-black">{t.mistakes}</h2>
      <section className="mx-[18px] mt-3.5 flex flex-col gap-2">
        {guide.mistakes.map((m, i) => (
          <div key={i} className="overflow-hidden rounded-2xl bg-surface">
            <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)} className="flex min-h-[52px] w-full items-center gap-3 px-3.5 text-start">
              <span className="flex size-6 flex-none items-center justify-center rounded-full bg-[#2A1212] text-[13px] font-black text-danger">!</span>
              <span className="flex-1 text-sm font-bold">{m.what}</span>
              <span className="text-lg text-muted">{open === i ? '−' : '+'}</span>
            </button>
            {open === i && (
              <div className="fade-in flex gap-2 px-3.5 pb-3.5 text-[13px] leading-snug text-soft">
                <span className="mt-1.5 size-1.5 flex-none rounded-full bg-ember" />
                <span><b className="text-paper">{t.fix}</b> {m.fix}</span>
              </div>
            )}
          </div>
        ))}
      </section>

      <h2 className="mx-[18px] mt-7 text-xl font-black">{t.tempo}</h2>
      <section className="mx-[18px] mt-3.5 rounded-[20px] bg-surface p-3.5">
        <div className="flex gap-2">
          {work.map((p, i) => (
            <div key={i} className="flex-1 rounded-xl bg-raised px-1 py-2.5 text-center" style={{ flexGrow: Math.max(1, p.s) }}>
              <div className={`text-[13px] font-extrabold ${p.on ? 'text-ember-2' : 'text-soft'}`}>{cues[p.cue]}</div>
              <div className="num mt-0.5 text-xs text-muted">{t.sec(p.s)}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[13px] leading-snug text-soft">{guide.breath}</p>
      </section>

      {why && (
        <>
          <h2 className="mx-[18px] mt-7 text-xl font-black">{t.why}</h2>
          <p className="mx-[18px] mt-2 rounded-[20px] bg-surface p-3.5 text-[13px] leading-normal text-soft">{why}</p>
        </>
      )}

      {onBack && (
        <div className="mx-[18px] mt-6">
          <button type="button" onClick={onBack} className="sweep flex h-14 w-full items-center justify-center rounded-2xl bg-ember text-[17px] font-black text-ink">{doneLabel ?? t.gotIt}</button>
        </div>
      )}
    </div>
  );
}
