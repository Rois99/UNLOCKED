'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase-browser';
import { confirmProofUpload, startProofUpload } from '@/app/trophy/actions';

type Labels = {
  pick: string; hint: string; uploading: string; done: string;
  errors: { type: string; size: string; skill: string; server: string; upload: string };
};

/** Picks a video and uploads it straight to private storage through a signed URL. */
export default function ProofUpload({ skillId, labels }: { skillId: string; labels: Labels }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<'idle' | 'uploading' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const upload = async (file: File) => {
    setError(null);
    setState('uploading');
    const started = await startProofUpload(skillId, file.type, file.size);
    if (!started.ok) {
      setError(labels.errors[started.error]);
      setState('idle');
      return;
    }
    const { error: upErr } = await createSupabaseBrowserClient()
      .storage.from('proofs').uploadToSignedUrl(started.path, started.token, file, { contentType: file.type });
    const confirmed = upErr ? { ok: false } : await confirmProofUpload(skillId, started.path);
    if (!confirmed.ok) {
      setError(labels.errors.upload);
      setState('idle');
      return;
    }
    setState('done');
    startTransition(() => router.refresh());
  };

  return (
    <div>
      <input ref={input} type="file" accept="video/mp4,video/quicktime,video/webm" className="sr-only" aria-label={labels.pick}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ''; }} />
      <button type="button" disabled={state === 'uploading'} onClick={() => input.current?.click()}
        className="flex h-12 w-full items-center justify-center rounded-xl border border-dashed border-gold-line text-sm font-bold text-gold hover:border-gold disabled:opacity-60">
        {state === 'uploading' ? labels.uploading : state === 'done' ? labels.done : labels.pick}
      </button>
      <p className="mt-1.5 text-center text-[11px] text-muted" role={error ? 'alert' : undefined}>{error ?? labels.hint}</p>
    </div>
  );
}
