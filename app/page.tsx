import Link from 'next/link';
import LandingDeck from '@/components/landing/LandingDeck';
import { FlameIcon } from '@/components/ui/icons';
import { getI18n } from '@/lib/i18n/server';

export const metadata = { title: 'UNLOCKED' };

/** The public front page: a short promise, a deck of five cards showing what the app does, and one clear way in. */
export default async function HomePage() {
  const { t, locale } = await getI18n();
  const l = t.landing;

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col overflow-x-clip bg-ink pb-[max(20px,env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between px-[18px] pt-[max(16px,env(safe-area-inset-top))]">
        <span className="flex items-center gap-[7px] text-[17px] font-black tracking-[.14em]"><FlameIcon size={18} className="flicker text-ember" />UNLOCKED</span>
        <Link href="/login" className="press flex h-10 items-center rounded-xl border border-[#2C2D32] px-3.5 text-sm font-bold text-soft hover:text-paper">{l.signIn}</Link>
      </header>

      <main className="flex flex-1 flex-col">
        <section className="rise-in px-[18px] pt-5">
          <h1 className="text-[32px] font-black leading-[1.1]">{l.titleA}<br /><span className="text-ember">{l.titleB}</span></h1>
        </section>

        <LandingDeck l={l} locale={locale} />

        <div className="mt-auto px-[18px] pt-6">
          <Link href="/register" className="press sweep flex h-[58px] items-center justify-center rounded-[18px] bg-ember text-lg font-black text-ink">{l.cta}</Link>
          <div className="mt-3 flex justify-center gap-4 text-[13px] text-[#9A9893]">
            <span>{l.have} <Link href="/login" className="font-extrabold text-paper">{l.signIn}</Link></span>
            <span aria-hidden>·</span>
            <Link href="/how" className="font-extrabold text-paper">{l.howLink}</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
