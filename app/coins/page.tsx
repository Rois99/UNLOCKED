import Link from 'next/link';
import AppShell, { BackLink } from '@/components/app/AppShell';
import { EmberCoinIcon, ForwardIcon } from '@/components/ui/icons';
import CountUp from '@/components/fx/CountUp';
import { requireUserId } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { loadCoins } from '@/lib/coins/coins';
import { loadPeriod } from '@/lib/training/period';
import { MAX_BONUS_PAUSE, MULTIPLIER, PRICES, completionBonus, periodMax, weekReward } from '@/lib/coins/rules';
import { buyAura, buyPauseDay } from './actions';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

const card = 'mx-[18px] mt-3 rounded-[20px] border border-line bg-surface p-4';

export default async function CoinsPage({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const { r } = await searchParams;
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const c = t.coins;
  const [coins, { active }] = await Promise.all([loadCoins(userId), loadPeriod(userId)]);
  const result = r ? c.results[r] : null;
  const good = r === 'pause' || r === 'aura';
  const fmt = (iso: string) => new Date(iso).toLocaleDateString(locale === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Jerusalem' });

  return (
    <AppShell active="profile" nav={t.nav}>
      <header className="px-[18px] pt-2.5">
        <BackLink href="/today">{c.back}</BackLink>
        <h1 className="mt-1 text-4xl font-black leading-none">{c.title}</h1>
      </header>

      {!coins.enabled ? (
        <p className={`${card} text-[13px] text-soft`}>{c.off}</p>
      ) : (
        <>
          {result && (
            <p role="status" className={`pop mx-[18px] mt-3 rounded-xl border px-3 py-2 text-[13px] font-bold ${good ? 'border-gold-line bg-gold-bg text-gold' : 'border-danger/40 text-danger'}`}>{result}</p>
          )}

          <section className="relative mx-[18px] mt-4 overflow-hidden rounded-[20px] bg-paper p-[18px] text-ink">
            <div className="text-xs font-bold text-ember-ink">{c.balance}</div>
            <div className="mt-1 flex items-center gap-3">
              <EmberCoinIcon size={44} className="float" />
              <CountUp value={coins.balance} className="num text-[56px] leading-none" />
            </div>
            {active ? (
              <p className="mt-2 text-[13px] text-dim">{c.periodNow(active.state.saved, active.weeks, weekReward(active.weeks))}</p>
            ) : (
              <Link href="/period" className="mt-3 flex h-11 items-center justify-center rounded-xl bg-ink text-sm font-black text-paper">{c.startPeriod}</Link>
            )}
          </section>

          <section className={card}>
            <h2 className="text-base font-extrabold">{c.shopTitle}</h2>
            <ul className="mt-2 divide-y divide-line">
              <ShopRow title={c.items.unlock.title} body={c.items.unlock.body} price={PRICES.unlock} afford={coins.balance >= PRICES.unlock}>
                <Link href="/coins/unlock" className="press flex h-10 items-center gap-1 rounded-xl bg-ember px-3 text-[13px] font-black text-ink">
                  <EmberCoinIcon size={14} />{PRICES.unlock}<ForwardIcon size={14} />
                </Link>
              </ShopRow>
              <ShopRow title={c.items.pause.title} body={c.items.pause.body} price={PRICES.pause} afford={coins.balance >= PRICES.pause}>
                <form action={buyPauseDay}>
                  <BuyButton price={PRICES.pause} disabled={!active || active.bonusPauseDays >= MAX_BONUS_PAUSE || coins.balance < PRICES.pause} />
                </form>
              </ShopRow>
              <ShopRow title={c.items.aura.title} body={c.items.aura.body} price={PRICES.aura} afford={coins.balance >= PRICES.aura}>
                {coins.owned.has('aura') ? (
                  <span className="flex h-10 items-center rounded-xl border border-gold-line px-3 text-[13px] font-bold text-gold">{c.owned}</span>
                ) : (
                  <form action={buyAura}><BuyButton price={PRICES.aura} disabled={coins.balance < PRICES.aura} /></form>
                )}
              </ShopRow>
            </ul>
          </section>

          <section className={card}>
            <h2 className="text-base font-extrabold">{c.howTitle}</h2>
            <ol className="mt-2 space-y-1.5 text-[13px] leading-normal text-soft">
              {c.how.map((line, i) => (
                <li key={i} className="flex gap-2"><span className="num flex size-5 flex-none items-center justify-center rounded-full bg-raised text-[11px] text-ember-2">{i + 1}</span>{line}</li>
              ))}
            </ol>
            <ul className="mt-3 grid gap-1.5">
              {Object.keys(MULTIPLIER).map(Number).map((w) => (
                <li key={w} className="flex items-center justify-between rounded-xl bg-ink/60 px-3 py-2 text-xs">
                  <span className="text-soft">{c.rates(w, weekReward(w), completionBonus(w))}</span>
                  <span className="num flex items-center gap-1 text-gold"><EmberCoinIcon size={12} />{c.upTo(periodMax(w))}</span>
                </li>
              ))}
            </ul>
          </section>

          {coins.history.length > 0 && (
            <section className="mx-[18px] mt-5">
              <h2 className="text-sm font-extrabold">{c.historyTitle}</h2>
              <ul className="mt-2 divide-y divide-line rounded-2xl border border-line bg-surface px-3.5">
                {coins.history.slice(0, 30).map((h) => (
                  <li key={h.ref} className="flex items-center justify-between py-2.5 text-[13px]">
                    <span className="text-soft">{c.reasons[h.reason] ?? h.reason}</span>
                    <span className="flex items-center gap-3">
                      <span className="text-[11px] text-muted">{fmt(h.createdAt)}</span>
                      <b dir="ltr" className={`num ${h.amount > 0 ? 'text-gold' : 'text-muted'}`}>{h.amount > 0 ? `+${h.amount}` : h.amount}</b>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </AppShell>
  );
}

function ShopRow({ title, body, children, afford }: { title: string; body: string; price: number; afford: boolean; children: React.ReactNode }) {
  return (
    <li className={`flex items-center gap-3 py-3 ${afford ? '' : 'opacity-80'}`}>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-extrabold">{title}</div>
        <p className="mt-0.5 text-xs leading-normal text-muted">{body}</p>
      </div>
      <div className="flex-none">{children}</div>
    </li>
  );
}

function BuyButton({ price, disabled }: { price: number; disabled: boolean }) {
  return (
    <button data-sound="spend" disabled={disabled} className="flex h-10 items-center gap-1 rounded-xl bg-ember px-3 text-[13px] font-black text-ink disabled:bg-raised disabled:text-muted">
      <EmberCoinIcon size={14} />{price}
    </button>
  );
}
