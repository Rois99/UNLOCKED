import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import { requireUserId } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { todaysLocation } from '@/lib/training/location';
import { extraOptions } from '@/lib/training/extraPlan';
import { LEVELS, LEVEL_SIZE, isLevel, weeklyTarget, type Level } from '@/lib/training/extra';
import { startExtra } from './actions';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

/**
 * Extra workout: computed only when asked, from this week's sets per pattern,
 * today's workout, this week's Tabata and the goals. The app recommends one or
 * two; the user picks.
 */
export default async function ExtraPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const userId = await requireUserId();
  const { t } = await getI18n();
  const x = t.styles.extra;
  const sp = await searchParams;
  const level: Level = isLevel(sp.level) ? sp.level : 'medium';
  const data = await extraOptions(userId, await todaysLocation(userId));

  const why = (kind: string, done: number, target: number) => {
    if (kind === 'tabata') return done > 0 ? x.why.tabataDone : x.why.tabataOpen;
    if (kind === 'weights') return x.why.weights(x.parts[data.weightsFor ?? 'pull']);
    const p = kind as 'legs' | 'pull' | 'push' | 'core';
    if ((data.today.get(p) ?? 0) >= 4) return x.why.today;
    if (data.next.includes(p)) return x.why.next;
    if (done >= target) return x.why.full(done);
    return x.why.behind(done, target);
  };

  return (
    <AppShell active="today" nav={t.nav}>
      <header className="flex items-center gap-2 px-[18px] pt-4">
        <Link href="/today" aria-label={t.styles.preview.back} className="flex size-11 items-center justify-center rounded-xl bg-surface hover:bg-raised">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className="ltr:rotate-180"><path d="m9 6 6 6-6 6" /></svg>
        </Link>
        <h1 className="text-[22px] font-black">{x.title}</h1>
      </header>
      <p className="mx-[18px] mt-2 text-sm leading-normal text-soft">{x.sub}</p>

      <section className="mx-[18px] mt-4">
        <h2 className="text-sm font-extrabold">{x.levelTitle}</h2>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {LEVELS.map((l) => (
            <Link key={l} href={`/today/extra?level=${l}`} replace scroll={false} aria-current={l === level ? 'true' : undefined}
              className={`press flex flex-col items-center rounded-2xl border px-2 py-2.5 ${l === level ? 'border-ember bg-ember-bg' : 'border-line bg-surface hover:border-line-2'}`}>
              <span className="text-[15px] font-black">{x.levels[l]}</span>
              <span className="text-[11px] text-muted">{x.levelMinutes(LEVEL_SIZE[l].minutes)}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-[18px] mt-4 space-y-2">
        {data.options.map((o) => (
          <form key={o.kind} action={startExtra}>
            <input type="hidden" name="kind" value={o.kind} />
            <input type="hidden" name="level" value={level} />
            <button type="submit"
              className={`press flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-start ${o.recommended ? 'border-ember bg-ember-bg' : 'border-line bg-surface hover:border-line-2'}`}>
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-[15px] font-black">
                  {x.names[o.kind]}
                  {o.recommended && <span className="rounded-md bg-ember px-1.5 py-0.5 text-[10px] font-extrabold text-ink">{x.recommended}</span>}
                </span>
                <span className="mt-0.5 block text-xs text-soft">{why(o.kind, o.doneThisWeek, o.target)}</span>
              </span>
              <span className="flex-none rounded-xl bg-raised px-3 py-2 text-xs font-extrabold">{x.start}</span>
            </button>
          </form>
        ))}
      </section>

      <section className="mx-[18px] mt-4 mb-6 rounded-2xl border border-line bg-surface p-3.5">
        <h2 className="text-sm font-extrabold">{x.weekTitle}</h2>
        <div className="mt-2 space-y-2">
          {(['legs', 'pull', 'push', 'core'] as const).map((p) => {
            const o = data.options.find((q) => q.kind === p);
            const target = o?.target ?? weeklyTarget(p, false, null);
            const done = data.week.get(p) ?? 0;
            return (
              <div key={p}>
                <div className="flex justify-between text-xs"><span className="font-bold">{x.names[p]}</span><span dir="ltr" className="text-muted">{done} / {target}</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-raised">
                  <div className="h-full rounded-full bg-ember" style={{ width: `${Math.min(100, Math.round((done / target) * 100))}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
