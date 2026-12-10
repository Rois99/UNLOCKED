'use client';

import { X, Video, Upload } from 'lucide-react';
import type { Skill } from '@/types';
import Button from '@/components/ui/Button';

interface UploadProofModalProps {
  skill: Skill;
  onClose: () => void;
}

export default function UploadProofModal({ skill, onClose }: UploadProofModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-ink/85 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal card */}
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-line-2 bg-surface shadow-[0_25px_60px_rgba(0,0,0,0.6)]">
        {/* Gradient accent line */}
        <div className="absolute top-0 left-6 right-6 h-px bg-gradient-to-r from-transparent via-ember to-transparent" />

        <div className="p-6">
          {/* Header */}
          <div className="mb-6 flex items-start justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-ember-2">
                Unlock Skill
              </p>
              <h2 className="mt-1 text-xl font-black text-paper">{skill.name}</h2>
              <p className="mt-1 text-sm text-muted">{skill.description}</p>
            </div>
            <button
              onClick={onClose}
              className="ml-4 mt-1 text-muted transition-colors hover:text-paper"
              aria-label="Close"
            >
              <X size={20} />
            </button>
          </div>

          {/* Drop zone */}
          <label className="group mb-5 flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed border-line-2 p-8 text-center transition-colors hover:border-ember/50 hover:bg-ember/5">
            <input type="file" accept="video/*" className="sr-only" />
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-ember/10 text-ember-2 transition-colors group-hover:bg-ember/20">
              <Video size={28} />
            </div>
            <div>
              <p className="text-sm font-semibold text-paper">Drop your proof video here</p>
              <p className="mt-0.5 text-xs text-muted">MP4, MOV, AVI — up to 500 MB</p>
            </div>
            <span className="text-xs text-ember-2 underline underline-offset-2 hover:text-ember-3">
              or browse files
            </span>
          </label>

          {/* XP info */}
          <div className="mb-5 rounded-lg border border-line-2/50 bg-raised p-3 text-xs text-muted">
            Your video is reviewed by community athletes. Earn{' '}
            <span className="font-bold text-gold">
              {skill.xp.toLocaleString()} XP
            </span>{' '}
            once your submission is approved.
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <Button variant="outline" size="md" onClick={onClose} className="flex-1">
              Cancel
            </Button>
            <Button variant="primary" size="md" className="flex-1">
              <Upload size={15} />
              Submit for Review
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
