import AppShell, { BackLink } from '@/components/app/AppShell';
import Link from 'next/link';
import { EmberCoinIcon, MedalIcon } from '@/components/ui/icons';
import { periodMax, weekReward } from '@/lib/coins/rules';
import { requireUserId } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { isoDate } from '@/lib/training/history';
import { loadPeriod, planDays } from '@/lib/training/period';
import { PERIOD_WEEKS, dayOf, pauseLength, pauseOn } from '@/lib/training/periodRules';
import { addPause, endPause, endPeriod, startPeriod } from './actions';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

const card = 'mx-[18px] mt-3 rounded-[20px] border border-line bg-surface p-4';
const pill = 'flex h-11 cursor-pointer items-center justify-center rounded-[10px] border border-line-2 text-[13px] text-soft peer-checked:border-paper peer-checked:bg-paper peer-checked:font-extrabold peer-checked:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-ember-2';

export default async function PeriodPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const pr = t.period;

  const [{ active, pauses, closed }, days] = await Promise.all([loadPeriod(userId), planDays(userId)]);
  const fmt = (iso: string) => dayOf(iso).toLocaleDateString(locale === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'long' });
  const today = isoDate(new Date());
  const own = active ? pauses.filter((p) => p.periodId === active.id) : [];
  const current = pauseOn(own, today);
  const error = e ? pr.errors[e] : null;

  return (
    <AppShell active="today" nav={t.nav}>
      <header className="px-[18px] pt-2.5">
        <BackLink href="/today">{pr.back}</BackLink>
        <h1 className="mt-1 text-4xl font-black leading-none">{pr.title}</h1>
      </header>

      {error && <p role="alert" className="mx-[18px] mt-3 rounded-xl border border-danger/40 px-3 py-2 text-[13px] text-danger">{error}</p>}

      {active ? (
        <>
          <section className="mx-[18px] mt-4 rounded-[20px] bg-paper p-[18px] text-ink">
            <div className="text-xs font-bold text-ember-ink">{pr.endsOn(fmt(active.state.endsOn))}</div>
            <h2 className="mt-1 text-[28px] font-black leading-none">{pr.weekOf(active.state.week, active.weeks)}</h2>
            <div className="mt-3 grid gap-1" style={{ gridTemplateColumns: `repeat(${active.weeks}, minmax(0, 1fr))` }}>
              {Array.from({ length: active.weeks }, (_, i) => (
                <i key={i} className={`h-2.5 rounded-[5px] ${i < active.state.saved ? 'bg-ember' : i < active.state.week ? 'bg-dim/40' : 'bg-paper-2'}`} />
              ))}
            </div>
            <p className="mt-2 text-[13px] text-dim">{pr.saved(active.state.saved)} · {pr.perWeek(active.daysPerWeek)}</p>
            <Link href="/coins" className="mt-2 flex items-center gap-1.5 text-xs font-bold text-ember-ink">
              <EmberCoinIcon size={14} />{t.coins.periodSoFar(active.state.saved * weekReward(active.weeks))}
            </Link>
            {current && <p className="mt-2 rounded-xl bg-paper-2 px-3 py-2 text-[13px] font-bold">{pr.pausedNow(fmt(current.endsOn))}</p>}
          </section>

          <section className={card}>
            <h2 className="text-base font-extrabold">{pr.pauseTitle}</h2>
            <p className="mt-1 text-xs leading-normal text-muted">{pr.pauseBody(active.state.pauseDaysLeft)}</p>
            {active.state.pauseDaysLeft > 0 ? (
              <form action={addPause} className="mt-3 flex items-end gap-2">
                <label className="min-w-0 flex-1 text-xs text-muted">
                  {pr.pauseFrom}
                  <input type="date" name="from" required min={today} defaultValue={today}
                    className="mt-1 h-11 w-full rounded-xl border border-line-2 bg-ink px-2 text-sm text-paper [color-scheme:dark]" />
                </label>
                <label className="w-20 text-xs text-muted">
                  {pr.pauseDays}
                  <select name="days" defaultValue={Math.min(3, active.state.pauseDaysLeft)}
                    className="mt-1 h-11 w-full rounded-xl border border-line-2 bg-ink px-2 text-sm text-paper">
                    {Array.from({ length: active.state.pauseDaysLeft }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                  </select>
                </label>
                <button className="h-11 rounded-xl border border-line-2 px-4 text-sm font-bold hover:border-line-3">{pr.pause}</button>
              </form>
            ) : (
              <p className="mt-2 text-[13px] text-soft">{pr.noPauseLeft}</p>
            )}
            {own.length > 0 && (
              <ul className="mt-3 divide-y divide-line border-t border-line">
                {own.map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-2 text-[13px]">
                    <span className="text-soft">{pr.pauseLine(fmt(p.startsOn), pauseLength(p))}</span>
                    {p.endsOn >= today && (
                      <form action={endPause.bind(null, p.id)}>
                        <button className="h-9 rounded-lg px-3 text-xs font-bold text-ember-2 hover:bg-ink/40">
                          {p.startsOn <= today ? pr.backNow : pr.cancel}
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <details className="mx-[18px] mt-5 text-center">
            <summary className="cursor-pointer text-[13px] text-muted">{pr.end}</summary>
            <form action={endPeriod} className="mt-2">
              <p className="text-xs text-muted">{pr.endBody}</p>
              <button className="mt-2 h-11 rounded-xl border border-line-2 px-4 text-sm text-soft">{pr.end}</button>
            </form>
          </details>
        </>
      ) : (
        <section className={card}>
          <p className="text-[13px] leading-normal text-soft">{pr.intro}</p>
          {days === 0 ? (
            <p className="mt-3 text-[13px] text-muted">{pr.noPlan}</p>
          ) : (
            <form action={startPeriod}>
              <p className="mt-4 text-xs text-muted">{pr.length}</p>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                {PERIOD_WEEKS.map((w) => (
                  <label key={w}>
                    <input type="radio" name="weeks" value={w} defaultChecked={w === 8} className="peer sr-only" />
                    <span className={`${pill} h-auto min-h-11 flex-col gap-0.5 py-1.5`}>
                      {pr.weeksOpt(w)}
                      <span className="num flex items-center gap-0.5 text-[10px] font-bold opacity-80"><EmberCoinIcon size={10} />{periodMax(w)}</span>
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted">{pr.perWeek(days)}</p>
              <button className="mt-3 h-12 w-full rounded-xl bg-ember text-sm font-black text-ink hover:bg-ember-2">{pr.start}</button>
            </form>
          )}
        </section>
      )}

      {closed.length > 0 && (
        <section className="mx-[18px] mt-5">
          <h2 className="text-sm font-extrabold">{pr.history}</h2>
          <ul className="mt-2 space-y-2">
            {closed.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-gold-line bg-gold-bg px-3.5 py-3">
                <MedalIcon className="flex-none text-gold" />
                <div>
                  <div className="text-sm font-extrabold">{pr.achievement(c.weeks)}</div>
                  <div className="text-xs text-gold-soft">{pr.achievementLine(c.savedWeeks, c.weeks, c.pauseDays)}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </AppShell>
  );
}
