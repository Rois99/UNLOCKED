import Link from 'next/link';
import { FlameIcon } from '@/components/ui/icons';
import { getI18n } from '@/lib/i18n/server';
import LoginForm from './LoginForm';

export const metadata = { title: 'UNLOCKED' };

export default async function LoginPage() {
  const { t } = await getI18n();
  const l = t.login;
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-ink px-5">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-32 mx-auto size-[380px] rounded-full bg-ember/15 blur-3xl" />
      <div className="stagger relative w-full max-w-[400px]">
        <Link href="/" className="flex items-center justify-center gap-2 text-lg font-black tracking-[.14em]">
          <FlameIcon size={20} className="flicker text-ember" />UNLOCKED
        </Link>
        <section className="mt-6 rounded-[24px] border border-line bg-surface p-6">
          <h1 className="text-3xl font-black">{l.title}</h1>
          <p className="mt-1 text-sm text-muted">{l.sub}</p>
          <LoginForm labels={l} />
        </section>
        <p className="mt-5 text-center text-sm text-muted">
          {l.newHere} <Link href="/register" className="font-extrabold text-ember-2 hover:text-ember-3">{l.register}</Link>
        </p>
        <p className="mt-2 text-center text-xs">
          <Link href="/" className="inline-flex min-h-11 items-center text-muted hover:text-soft">{l.home}</Link>
        </p>
      </div>
    </div>
  );
}
