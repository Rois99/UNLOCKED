'use client';

import { useState, useTransition } from 'react';
import Avatar from '@/components/avatar/Avatar';
import { BUILDS, HAIR_COLORS, HAIR_STYLES, SKINS, type AvatarLook } from '@/lib/avatar';
import { dictionaries, type Locale } from '@/lib/i18n/dictionaries';
import { saveAvatar } from './actions';

/** A neutral demo heat so the figure reads as the muscle map while editing. */
const PREVIEW_LEVELS = { lats: 3, biceps: 3, forearms: 2, rdelts: 2, traps: 2, chest: 3, triceps: 2, delts: 2, abs: 1, obliques: 1, lowback: 1, glutes: 2, quads: 2, hams: 1, calves: 0 };

export default function AvatarEditor({ initial, locale }: { initial: AvatarLook; locale: Locale }) {
  const a = dictionaries[locale].avatar;
  const [look, setLook] = useState<AvatarLook>(initial);
  const [pending, start] = useTransition();
  const set = (patch: Partial<AvatarLook>) => setLook((l) => ({ ...l, ...patch }));

  const pill = (on: boolean) =>
    `h-[42px] rounded-[10px] border text-[13px] ${on ? 'border-paper bg-paper font-extrabold text-ink' : 'border-line-2 bg-surface text-soft hover:border-line-3'}`;
  const dot = (on: boolean) => `rounded-full border-2 border-ink ${on ? 'shadow-[0_0_0_2px_#FF6B1A]' : 'shadow-[0_0_0_2px_#2C2D32]'}`;

  return (
    <>
      <section className="mx-[18px] mt-3.5 flex justify-center gap-6 rounded-[20px] border border-line bg-surface py-2.5">
        <div className="w-[104px]"><Avatar view="front" look={look} levels={PREVIEW_LEVELS} label={a.front} /></div>
        <div className="w-[104px]"><Avatar view="back" look={look} levels={PREVIEW_LEVELS} label={a.backView} /></div>
      </section>

      <fieldset className="mx-[18px] mt-4">
        <legend className="text-[13px] font-bold text-soft">{a.build}</legend>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {BUILDS.map((b) => (
            <button key={b} type="button" aria-pressed={look.build === b} onClick={() => set({ build: b })} className={pill(look.build === b)}>{a.builds[b]}</button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mx-[18px] mt-4">
        <legend className="text-[13px] font-bold text-soft">{a.skin}</legend>
        <div className="mt-2 flex flex-wrap gap-2.5">
          {SKINS.map((c, i) => (
            <button key={c} type="button" aria-label={a.skins[i]} aria-pressed={look.skin === c} onClick={() => set({ skin: c })}
              className={`size-10 ${dot(look.skin === c)}`} style={{ background: c }} />
          ))}
        </div>
      </fieldset>

      <fieldset className="mx-[18px] mt-4">
        <legend className="text-[13px] font-bold text-soft">{a.hair}</legend>
        <div className="mt-2 grid grid-cols-5 gap-1.5">
          {HAIR_STYLES.map((h) => (
            <button key={h} type="button" aria-pressed={look.hairStyle === h} onClick={() => set({ hairStyle: h })} className={pill(look.hairStyle === h)}>{a.hairs[h]}</button>
          ))}
        </div>
      </fieldset>

      <section className="mx-[18px] mt-4 flex items-end justify-between gap-3">
        <fieldset>
          <legend className="text-[13px] font-bold text-soft">{a.hairColor}</legend>
          <div className="mt-2 flex gap-2">
            {HAIR_COLORS.map((c, i) => (
              <button key={c} type="button" aria-label={a.hairColors[i]} aria-pressed={look.hairColor === c} onClick={() => set({ hairColor: c })}
                className={`size-[34px] ${dot(look.hairColor === c)}`} style={{ background: c }} />
            ))}
          </div>
        </fieldset>
        <button type="button" aria-pressed={look.beard} onClick={() => set({ beard: !look.beard })} className={`${pill(look.beard)} px-4`}>
          {look.beard ? a.beardOn : a.beardOff}
        </button>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-ink via-ink to-transparent pt-6" style={{ paddingBottom: 'calc(22px + env(safe-area-inset-bottom, 0px))' }}>
        <div className="mx-auto max-w-[480px] px-[18px]">
          <button type="button" disabled={pending} onClick={() => start(() => saveAvatar(look))}
            className="flex h-14 w-full items-center justify-center rounded-2xl bg-ember text-[17px] font-black text-ink disabled:opacity-60">
            {pending ? a.saving : a.save}
          </button>
        </div>
      </div>
    </>
  );
}
