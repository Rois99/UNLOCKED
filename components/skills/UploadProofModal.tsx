'use client';

import Link from 'next/link';
import { X } from 'lucide-react';
import type { Skill } from '@/types';

export type SkillLink = { href: string; label: string };
export type SkillSheetLabels = { close: string; noGoal: string };
export type SkillInfo = { target: string | null; standard: string | null; link: SkillLink | null };

/**
 * A skill's sheet in the tree: what it takes (target and standard) and one
 * next step: open the trophy, plan an attempt, or set it as a goal. Pilot
 * verification is self-report plus a video on the trophy screen, so there is
 * no review or XP step here.
 */
export default function UploadProofModal({ skill, info, labels, onClose }: {
  skill: Skill; info: SkillInfo | undefined; labels: SkillSheetLabels; onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={skill.name}>
      <div className="absolute inset-0 bg-ink/85 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-line-2 bg-surface p-5 shadow-[0_25px_60px_rgba(0,0,0,0.6)]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-black text-paper">{skill.name}</h2>
            {info?.target && <p className="mt-0.5 text-sm font-bold text-gold">{info.target}</p>}
          </div>
          <button onClick={onClose} className="flex size-10 flex-none items-center justify-center rounded-lg text-muted hover:text-paper" aria-label={labels.close}>
            <X size={20} />
          </button>
        </div>
        {skill.description && <p className="mt-2 text-sm leading-normal text-muted">{skill.description}</p>}
        {info?.standard && (
          <ul className="mt-3 space-y-1 rounded-xl bg-raised p-3 text-[13px] text-soft">
            {info.standard.split(/[,،;]/).map((s) => s.trim()).filter(Boolean).map((s) => <li key={s}>✓ {s}</li>)}
          </ul>
        )}
        {info?.link ? (
          <Link href={info.link.href} className="mt-4 flex h-12 items-center justify-center rounded-xl bg-ember text-sm font-black text-ink hover:bg-ember-2">
            {info.link.label}
          </Link>
        ) : (
          <p className="mt-4 text-xs text-muted">{labels.noGoal}</p>
        )}
      </div>
    </div>
  );
}
