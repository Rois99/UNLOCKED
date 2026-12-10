import Link from 'next/link';
import Avatar from '@/components/avatar/Avatar';
import { CupIcon, EmberCoinIcon, FlameIcon } from '@/components/ui/icons';
import { getI18n } from '@/lib/i18n/server';

export const metadata = { title: 'UNLOCKED' };

const HERO_LEVELS = { lats: 4, biceps: 3, forearms: 2, rdelts: 2, traps: 3, chest: 4, triceps: 3, delts: 3, abs: 2, obliques: 1, lowback: 1, glutes: 2, quads: 2, hams: 1, calves: 1 };

/** The public front page: what the app does, in the user's language, with one clear way in. */
export default async function HomePage() {
  const { t } = await getI18n();
  const l = t.landing;

  return (
    <div className="min-h-dvh overflow-x-clip bg-ink">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-divider bg-ink/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-5">
          <span className="flex items-center gap-2 text-lg font-black tracking-[.14em]"><FlameIcon size={18} className="flicker text-ember" />UNLOCKED</span>
          <Link href="/login" className="press flex h-10 items-center rounded-xl border border-line-2 px-4 text-sm font-bold text-soft hover:text-paper">{l.signIn}</Link>
        </div>
      </header>

      <main>
        {/* ── Hero ─────────────────────────────────────────────── */}
        <section className="relative mx-auto grid max-w-5xl items-center gap-6 px-5 pb-10 pt-24 md:grid-cols-[1.1fr_.9fr] md:pt-28">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-24 mx-auto size-[420px] rounded-full bg-ember/15 blur-3xl" />
          <div className="stagger relative">
            <span className="inline-flex items-center gap-2 rounded-full border border-ember-line bg-ember-bg px-3 py-1 text-xs font-bold text-ember-2">
              <span className="size-1.5 rounded-full bg-ember shine" />{l.kicker}
            </span>
            <h1 className="mt-4 text-[clamp(36px,8vw,60px)] font-black leading-[1.05] text-balance">{l.title}</h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-soft">{l.body}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href="/register" className="press sweep glow flex h-14 items-center rounded-2xl bg-ember px-7 text-lg font-black text-ink">{l.cta}</Link>
              <Link href="/login" className="press flex h-14 items-center px-2 text-sm text-muted hover:text-soft">
                {l.have} <b className="ms-1 text-paper">{l.signIn}</b>
              </Link>
            </div>
            <dl className="mt-8 flex gap-6">
              {l.stats.map((s) => (
                <div key={s.label}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="num text-3xl text-ember-2">{s.value}</dd>
                  <dd className="text-xs text-muted">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-[360px]">
            <div className="fade-up rounded-[24px] border border-line bg-surface p-4" style={{ animationDelay: '.2s' }}>
              <div className="flex items-center gap-4">
                <div className="aura w-[64px] flex-none"><Avatar view="front" levels={HERO_LEVELS} label="" /></div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold">{l.heroCardTitle}</div>
                  <p className="mt-0.5 text-xs leading-normal text-muted">{l.heroCardBody}</p>
                  <div className="mt-2 flex gap-1.5 text-xs">
                    <span className="flex items-center gap-1 rounded-[9px] border border-ember-line bg-ember-bg px-2 py-0.5 font-extrabold text-ember-2"><FlameIcon size={13} className="flicker text-ember" />7</span>
                    <span className="flex items-center gap-1 rounded-[9px] border border-gold-line bg-gold-bg px-2 py-0.5 font-extrabold text-gold"><EmberCoinIcon size={13} />240</span>
                  </div>
                </div>
              </div>
              <div className="pop mt-3 flex items-center gap-2 rounded-2xl border border-gold-line bg-gold-bg px-3 py-2 text-sm font-extrabold" style={{ animationDelay: '.8s' }}>
                <CupIcon size={20} className="float text-gold" />{l.heroTrophy}
              </div>
            </div>
          </div>
        </section>

        {/* ── How it works ─────────────────────────────────────── */}
        <section className="mx-auto max-w-5xl px-5 py-12">
          <h2 className="reveal text-3xl font-black">{l.howTitle}</h2>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2">
            {l.steps.map((s, i) => (
              <li key={s.title} className="reveal flex gap-4 rounded-[20px] border border-line bg-surface p-5">
                <span className="num flex size-10 flex-none items-center justify-center rounded-xl bg-ember text-lg text-ink">{i + 1}</span>
                <div>
                  <h3 className="text-lg font-extrabold">{s.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* ── Extras ───────────────────────────────────────────── */}
        <section className="mx-auto max-w-5xl px-5 py-6">
          <h2 className="reveal text-3xl font-black">{l.extrasTitle}</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-3">
            {l.extras.map((x) => (
              <li key={x.title} className="reveal rounded-[20px] border border-line bg-raised p-5">
                <h3 className="text-base font-extrabold">{x.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{x.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-5xl px-5 pb-20 pt-10">
          <div className="reveal rounded-[28px] bg-paper p-8 text-center text-ink">
            <h2 className="text-[clamp(26px,5vw,40px)] font-black leading-tight text-balance">{l.finalTitle}</h2>
            <Link href="/register" className="press sweep mt-5 inline-flex h-14 items-center rounded-2xl bg-ink px-7 text-lg font-black text-paper">{l.join}</Link>
          </div>
        </section>
      </main>
    </div>
  );
}
