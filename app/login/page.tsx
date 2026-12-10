'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, Mail, Lock, AlertCircle } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase-browser';
import Button from '@/components/ui/Button';
import { setLocaleCookie } from '@/lib/i18n/client';
import { isLocale } from '@/lib/i18n/dictionaries';

export default function LoginPage() {
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();

  const [showPassword, setShowPassword] = useState(false);
  const [form,         setForm]         = useState({ email: '', password: '' });
  const [error,        setError]        = useState<string | null>(null);
  const [loading,      setLoading]      = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const { data: signIn, error: authError } = await supabase.auth.signInWithPassword({
      email:    form.email.trim(),
      password: form.password,
    });

    if (authError) {
      setError('Wrong credentials. Check your email and password.');
      setLoading(false);
      return;
    }

    // Render the app in the language saved on the user's profile.
    const { data: profile } = await supabase
      .from('profiles')
      .select('language')
      .eq('id', signIn.user.id)
      .single();
    if (isLocale(profile?.language)) setLocaleCookie(profile.language);

    router.push('/today');
    router.refresh();
  };

  return (
    <div dir="ltr" className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink px-4">
      {/* Decorative glow blobs */}
      <div className="pointer-events-none absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-ember/8 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 right-1/4 h-96 w-96 rounded-full bg-duo/8 blur-3xl" />

      {/* Subtle grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(34,211,238,1) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,1) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Card */}
      <div className="relative z-10 w-full max-w-sm">
        {/* Gradient accent line */}
        <div className="mb-px h-px w-full rounded-t-2xl bg-gradient-to-r from-transparent via-ember to-transparent" />

        <div className="rounded-2xl border border-line-2/60 bg-surface p-8 shadow-[0_30px_80px_rgba(0,0,0,0.5)] backdrop-blur-xl">

          {/* Logo */}
          <div className="mb-8 flex flex-col items-center gap-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-ember to-ember-ink border border-line-2">
              <UnlockSVG />
            </div>
            <div className="text-center">
              <h1 className="text-2xl font-black uppercase tracking-[0.2em] text-paper">
                Unlocked
              </h1>
              <p className="mt-1 text-xs text-muted">
                Welcome back, Warrior.
              </p>
            </div>
          </div>

          {/* Error banner */}
          {error && (
            <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-3 text-sm text-danger">
              <AlertCircle size={15} className="shrink-0" />
              {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-muted">
                Email
              </label>
              <div className="relative">
                <Mail
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="e.g. rois@unlocked.app"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  required
                  className="w-full rounded-lg border border-line-2 bg-raised py-3 pl-10 pr-4 text-sm text-paper placeholder:text-muted/70 transition-all focus:border-ember/60 focus:outline-none focus:ring-2 focus:ring-ember"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-widest text-muted">
                Password
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  required
                  className="w-full rounded-lg border border-line-2 bg-raised py-3 pl-10 pr-12 text-sm text-paper placeholder:text-muted/70 transition-all focus:border-ember/60 focus:outline-none focus:ring-2 focus:ring-ember"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted transition-colors hover:text-soft"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Forgot */}
            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="text-xs text-muted hover:text-ember-2 transition-colors"
              >
                Forgot password?
              </Link>
            </div>

            {/* Submit */}
            <Button
              variant="primary"
              size="md"
              type="submit"
              className="mt-2 w-full"
              disabled={loading}
            >
              {loading ? 'Signing in…' : 'Sign In'}
            </Button>
          </form>

          {/* Divider */}
          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-raised" />
            <span className="text-xs text-muted/70">or</span>
            <div className="h-px flex-1 bg-raised" />
          </div>

          {/* Register */}
          <p className="text-center text-sm text-muted">
            New to the arena?{' '}
            <Link
              href="/register"
              className="font-semibold text-ember-2 hover:text-ember-3 transition-colors"
            >
              Create an Account
            </Link>
          </p>
        </div>

        {/* Back to landing */}
        <p className="mt-6 text-center text-xs text-muted/70">
          <Link href="/" className="hover:text-muted transition-colors">
            ← Back to home
          </Link>
        </p>
      </div>
    </div>
  );
}

function UnlockSVG() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-ember-2"
    >
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 9.9-1" />
    </svg>
  );
}
