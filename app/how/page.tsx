import Link from 'next/link';
import { FlameIcon } from '@/components/ui/icons';
import { getI18n } from '@/lib/i18n/server';

export const metadata = { title: 'UNLOCKED · How it works' };

/** Public "how it works": four steps from the first day to the trophy, the reasons to come back, and the way in. */
export default async function HowPage() {
  const { t } = await getI18n();
  const l = t.landing;

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] overflow-x-clip bg-ink pb-[max(28px,env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between px-[18px] pt-[max(16px,env(safe-area-inset-top))]">
        <Link href="/" className="press flex h-10 items-center gap-1.5 rounded-xl bg-[#17181B] pe-3 ps-2 text-[13px] font-bold text-paper">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className="ltr:rotate-180"><path d="m9 6 6 6-6 6" /></svg>
          {l.back}
        </Link>
        <span className="flex items-center gap-1.5 text-sm font-black tracking-[.14em]"><FlameIcon size={15} className="text-ember" />UNLOCKED</span>
      </header>

      <section className="rise-in px-[18px] pt-[26px]">
        <h1 className="text-[38px] font-black leading-[1.05]">{l.howTitle}</h1>
        <p className="mt-2 text-[15px] leading-normal text-soft">{l.howSub}</p>
      </section>

      <ol className="mx-[18px] mt-6">
        {l.steps.map((s, i) => (
          <li key={s.title} className={`rise-in relative flex gap-3.5 ${i < l.steps.length - 1 ? 'pb-[22px]' : ''}`} style={{ animationDelay: `${0.1 + i * 0.08}s` }}>
            {i < l.steps.length - 1 && <span aria-hidden className="absolute bottom-0 start-[21px] top-11 w-0.5 bg-[#2C2D32]" />}
            <span className="num relative flex size-11 flex-none items-center justify-center rounded-[14px] bg-ember text-lg text-ink">{i + 1}</span>
            <div className="flex-1 pt-0.5">
              <h3 className="text-lg font-black">{s.title}</h3>
              <p className="mt-1 text-sm leading-normal text-soft">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="mx-[18px] mt-[34px] text-[22px] font-black">{l.extrasTitle}</h2>
      <section className="mx-[18px] mt-3 flex flex-col gap-2">
        {l.extras.map((x) => (
          <div key={x.title} className="reveal rounded-[18px] border border-[#222327] bg-[#141518] px-4 py-3.5">
            <div className="text-[15px] font-black">{x.title}</div>
            <div className="mt-[3px] text-[13px] leading-normal text-soft">{x.body}</div>
          </div>
        ))}
      </section>

      <section className="reveal mx-[18px] mt-6 rounded-3xl bg-paper px-[18px] py-[22px] text-center text-ink">
        <h2 className="text-2xl font-black leading-[1.2]">{l.finalA}<br />{l.finalB}</h2>
        <Link href="/register" className="press mt-3.5 flex h-[54px] items-center justify-center rounded-2xl bg-ink text-[17px] font-black text-paper">{l.join}</Link>
      </section>
    </div>
  );
}
