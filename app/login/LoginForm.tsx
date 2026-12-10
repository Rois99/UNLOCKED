'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase-browser';
import { setLocaleCookie } from '@/lib/i18n/client';
import { isLocale, type Dictionary } from '@/lib/i18n/dictionaries';
import { unlockAudio } from '@/lib/sound';

/** Email + password sign-in; then the app opens in the language saved on the profile. */
export default function LoginForm({ labels }: { labels: Dictionary['login'] }) {
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    setError(null);
    setLoading(true);
    const supabase = createSupabaseBrowserClient();
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email: form.email.trim(), password: form.password });
    if (authError) {
      setError(labels.wrong);
      setLoading(false);
      return;
    }
    const { data: profile } = await supabase.from('profiles').select('language').eq('id', data.user.id).single();
    if (isLocale(profile?.language)) setLocaleCookie(profile.language);
    router.push('/today');
    router.refresh();
  };

  const input = 'h-[52px] w-full rounded-xl border border-line-2 bg-ink px-3.5 text-base text-paper placeholder:text-muted/60 focus:border-ember focus:outline-none';

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      {error && <p role="alert" className="pop rounded-xl border border-danger/40 bg-danger/10 px-3 py-2.5 text-[13px] font-bold text-danger">{error}</p>}
      <label className="block text-xs font-bold text-muted">
        {labels.email}
        <input type="email" dir="ltr" autoComplete="email" required value={form.email}
          onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className={`${input} mt-1.5 text-start`} />
      </label>
      <label className="block text-xs font-bold text-muted">
        {labels.password}
        <span dir="ltr" className="relative mt-1.5 block">
          <input type={show ? 'text' : 'password'} dir="ltr" autoComplete="current-password" required value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} className={`${input} pe-14`} />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? labels.hide : labels.show}
            className="absolute inset-y-0 end-0 flex w-12 items-center justify-center text-muted hover:text-soft">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
              {show && <path d="M4 4l16 16" />}
            </svg>
          </button>
        </span>
      </label>
      <button type="submit" disabled={loading}
        className="sweep flex h-14 w-full items-center justify-center rounded-2xl bg-ember text-lg font-black text-ink disabled:opacity-60">
        {loading ? labels.loading : labels.submit}
      </button>
    </form>
  );
}
