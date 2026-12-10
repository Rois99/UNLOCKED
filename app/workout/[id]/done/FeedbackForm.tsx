'use client';

import { useState, useTransition } from 'react';
import type { Feedback } from '@/types';
import { dictionaries, type Locale } from '@/lib/i18n/dictionaries';
import { saveFeedback } from '../../actions';

interface Props {
  workoutId:   string;
  exercises:   { id: string; name: string }[];
  locale:      Locale;
  finishLabel: string;
}

/** "How was it?" and the finish button. The answer shapes the next workout. */
export default function FeedbackForm({ workoutId, exercises, locale, finishLabel }: Props) {
  const t  = dictionaries[locale].donePage;
  const dn = dictionaries[locale].done;
  const [feedback, setFeedback] = useState<Feedback>('ok');
  const [hard,     setHard]     = useState<string[]>([]);
  const [note,     setNote]     = useState('');
  const [pending,  startTransition] = useTransition();

  const submit = () => startTransition(() => saveFeedback(workoutId, feedback, note, hard));

  return (
    <>
      <section className="mx-[18px] mt-[18px]">
        <h2 className="text-sm font-extrabold">{dn.howWasIt}</h2>
        <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label={dn.howWasIt}>
          {(['easy', 'ok', 'hard'] as const).map((f) => (
            <button key={f} type="button" role="radio" aria-checked={feedback === f} onClick={() => setFeedback(f)}
              className={`h-11 rounded-xl border text-sm ${
                feedback === f ? 'border-paper bg-paper font-extrabold text-ink' : 'border-line-2 text-soft hover:border-line-3'}`}>
              {t[f]}
            </button>
          ))}
        </div>
        <div className="mt-2 text-xs text-muted">{dn.coachNote}</div>

        <details className="mt-3">
          <summary className="cursor-pointer text-xs font-bold text-ember-2">{dn.more}</summary>
          <div className="mt-3 space-y-3">
            {exercises.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs text-muted">{t.hardOnes}</p>
                <div className="flex flex-wrap gap-2">
                  {exercises.map((e) => {
                    const on = hard.includes(e.id);
                    return (
                      <button key={e.id} type="button" aria-pressed={on}
                        onClick={() => setHard(on ? hard.filter((x) => x !== e.id) : [...hard, e.id])}
                        className={`min-h-9 rounded-[10px] border px-3 text-xs ${on ? 'border-gold bg-gold-bg text-gold' : 'border-line-2 text-soft'}`}>
                        {e.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <label className="block space-y-2">
              <span className="text-xs text-muted">{t.note}</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} placeholder={t.notePh}
                className="w-full rounded-xl border border-line-2 bg-surface px-3 py-2 text-sm text-paper placeholder:text-muted/70 focus:border-ember-2 focus:outline-none" />
            </label>
          </div>
        </details>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-ink via-ink to-transparent pt-6" style={{ paddingBottom: 'calc(24px + env(safe-area-inset-bottom, 0px))' }}>
        <div className="mx-auto max-w-[480px] px-[18px]">
          <button type="button" disabled={pending} onClick={submit}
            className="flex h-[58px] w-full items-center justify-center rounded-2xl bg-ember text-[17px] font-black text-ink transition-transform active:scale-[.98] disabled:opacity-60">
            {finishLabel}
          </button>
        </div>
      </div>
    </>
  );
}
