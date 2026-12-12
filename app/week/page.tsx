import AppShell, { BackLink } from '@/components/app/AppShell';
import { requireUserId } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { loadHistory, loadNextWeek, loadWeekPlan } from '@/lib/training/history';
import { weekStart } from '@/lib/progress';
import { hasBackToBack, moveDay, suggestWeek, weekBalance } from '@/lib/training/rules';
import { moveToday, saveWeek, applyDays, waiveOne, mergeTwo, cancelMerge } from './actions';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

const card = 'mx-[18px] mt-3 rounded-[20px] border border-line bg-surface p-4';
const pill = 'flex h-11 cursor-pointer items-center justify-center rounded-[10px] border border-line-2 text-[13px] text-soft peer-checked:border-paper peer-checked:bg-paper peer-checked:font-extrabold peer-checked:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-ember-2';

export default async function WeekPage({ searchParams }: { searchParams: Promise<{ e?: string; to?: string }> }) {
  const { e, to } = await searchParams;
  const userId = await requireUserId();
  const { t } = await getI18n();
  const wk = t.week;

  const [plan, history, next] = await Promise.all([loadWeekPlan(userId), loadHistory(userId), loadNextWeek(userId)]);
  const now = new Date();
  const today = now.getDay();
  const sunday = weekStart(now).getTime();
  const doneDays = [...new Set(history.filter((w) => Date.parse(w.finishedAt) >= sunday).map((w) => new Date(w.finishedAt).getDay()))];
  const doneToday = doneDays.includes(today);
  const bal = weekBalance(plan.days.length, doneDays, today, doneToday);
  const names = (days: number[]) => days.map((d) => t.weekdays[d]).join(', ');
  // Merging needs two workouts still to do this week and its migration.
  const canMerge = plan.mergeReady && !plan.mergePending && bal.owed >= 2;
  // Days the user can free by merging: planned days not trained yet.
  const freeable = (plan.days as number[]).filter((d) => !doneDays.includes(d));

  // Moving today's workout: later days of this week that are not planned yet.
  const planned = plan.days as number[];
  const canMove = planned.includes(today) && !doneToday;
  const later = Array.from({ length: 6 - today }, (_, i) => today + 1 + i).filter((d) => !planned.includes(d));
  const target = to !== undefined ? Number(to) : null;
  const preview = target !== null && later.includes(target) ? moveDay(plan.days, today, target) : null;
  const clash = preview && hasBackToBack(preview) ? preview.find((d, i) => i > 0 && d - preview[i - 1] === 1) : undefined;
  const suggestion = preview ? suggestWeek(doneDays, Math.max(0, plan.days.length - doneDays.length), today + 1) : null;

  return (
    <AppShell active="today" nav={t.nav}>
      <header className="px-[18px] pt-2.5">
        <BackLink href="/today">{wk.back}</BackLink>
        <h1 className="mt-1 text-4xl font-black leading-none">{wk.title}</h1>
        <p className="mt-2 text-[13px] leading-normal text-muted">{wk.body}</p>
      </header>

      {e && wk.errors[e] && <p role="alert" className="mx-[18px] mt-3 rounded-xl border border-danger/40 px-3 py-2 text-[13px] text-danger">{wk.errors[e]}</p>}

      {bal.short && plan.days.length > 1 && (
        <section className="mx-[18px] mt-3 rounded-[20px] border border-ember-line bg-ember-bg p-4">
          <h2 className="text-sm font-extrabold">{wk.shortTitle(bal.owed, bal.daysLeft)}</h2>
          <p className="mt-1 text-xs leading-normal text-ember-soft">{canMerge ? wk.shortBodyMerge : wk.shortBody}</p>
          {canMerge && <form action={mergeTwo}><button className="mt-3 h-11 w-full rounded-xl bg-ember text-sm font-black text-ink">{wk.merge}</button></form>}
          <form action={waiveOne}><button className={canMerge ? 'mt-2 h-11 w-full rounded-xl border border-ember-line text-sm font-bold text-ember-soft' : 'mt-3 h-11 w-full rounded-xl bg-ember text-sm font-black text-ink'}>{wk.waive}</button></form>
        </section>
      )}

      {plan.mergePending && (
        <section className="mx-[18px] mt-3 rounded-[20px] border border-ember-line bg-ember-bg p-4">
          <h2 className="text-sm font-extrabold">{wk.mergePendingTitle}</h2>
          <p className="mt-1 text-xs leading-normal text-ember-soft">{wk.mergePendingBody(plan.mergeDrop !== null ? t.weekdays[plan.mergeDrop] : null)}</p>
          <form action={cancelMerge}><button className="mt-3 h-11 w-full rounded-xl border border-ember-line text-sm font-bold text-ember-soft">{wk.cancelMerge}</button></form>
        </section>
      )}
      {plan.mergeReady && next.mergePending && (
        <section className="mx-[18px] mt-3 rounded-[20px] border border-ember-line bg-ember-bg p-4">
          <h2 className="text-sm font-extrabold">{wk.mergeNextPendingTitle}</h2>
          <p className="mt-1 text-xs leading-normal text-ember-soft">{wk.mergeNextPendingBody(next.mergeDrop !== null ? t.weekdays[next.mergeDrop] : null)}</p>
          <form action={cancelMerge}>
            <input type="hidden" name="week" value="next" />
            <button className="mt-3 h-11 w-full rounded-xl border border-ember-line text-sm font-bold text-ember-soft">{wk.cancelMerge}</button>
          </form>
        </section>
      )}

      {plan.mergeReady && ((canMerge && !bal.short) || (!next.mergePending && next.days.length >= 2)) && (
        <section className={card}>
          <h2 className="text-base font-extrabold">{wk.mergeTitle}</h2>
          <p className="mt-1 text-xs leading-normal text-muted">{wk.mergeBody}</p>
          {([
            ...(canMerge && !bal.short ? [{ week: 'this', title: wk.mergeThisWeek, days: freeable }] : []),
            ...(!next.mergePending && next.days.length >= 2 ? [{ week: 'next', title: wk.mergeNextWeek, days: next.days as number[] }] : []),
          ]).map((w) => (
            <form key={w.week} action={mergeTwo} className="mt-3 border-t border-line pt-3 first-of-type:border-t-0">
              <input type="hidden" name="week" value={w.week} />
              <p className="text-[13px] font-extrabold">{w.title}</p>
              <p className="mt-0.5 text-xs text-soft">{wk.mergeWhich}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {w.days.map((d, i) => (
                  <label key={d} className="relative">
                    <input type="radio" name="drop" value={d} defaultChecked={i === 0} className="peer sr-only" />
                    <span className={`${pill} px-3.5`}>{t.weekdays[d]}</span>
                  </label>
                ))}
              </div>
              <button className="mt-3 h-11 w-full rounded-xl bg-paper text-sm font-extrabold text-ink">{wk.merge}</button>
            </form>
          ))}
        </section>
      )}

      {canMove && (
        <section className={card}>
          <h2 className="text-base font-extrabold">{wk.moveTitle}</h2>
          {later.length === 0 ? (
            <p className="mt-1 text-xs text-muted">{wk.noLater}</p>
          ) : preview && clash !== undefined && suggestion ? (
            <div className="mt-2">
              <p className="text-xs leading-normal text-soft">{wk.backToBack(t.weekdays[clash - 1], t.weekdays[clash])}</p>
              <p className="mt-2 text-[13px] font-bold">{wk.suggestion(names(suggestion))}</p>
              <div className="mt-3 flex gap-2">
                <form action={applyDays.bind(null, suggestion)} className="flex-1">
                  <button className="h-11 w-full rounded-xl bg-paper text-sm font-extrabold text-ink">{wk.useSuggestion}</button>
                </form>
                <form action={moveToday} className="flex-1">
                  <input type="hidden" name="to" value={target!} />
                  <button className="h-11 w-full rounded-xl border border-line-2 text-sm text-soft">{wk.moveAnyway}</button>
                </form>
              </div>
            </div>
          ) : preview ? (
            <form action={moveToday} className="mt-3">
              <input type="hidden" name="to" value={target!} />
              <button className="h-11 w-full rounded-xl bg-paper text-sm font-extrabold text-ink">{wk.moveTo(t.weekdays[target!])}</button>
            </form>
          ) : (
            <>
              <p className="mt-1 text-xs text-muted">{wk.moveBody}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {later.map((d) => (
                  <a key={d} href={`/week?to=${d}`} className="flex h-11 items-center rounded-[10px] border border-line-2 px-3 text-[13px] text-soft hover:border-line-3">
                    {t.weekdays[d]}
                  </a>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      <section className={card}>
        <form action={saveWeek}>
          <div className="grid grid-cols-7 gap-1.5">
            {t.weekdaysShort.map((d, i) => (
              <label key={i}>
                <input type="checkbox" name="day" value={i} defaultChecked={plan.days.includes(i as never)} className="peer sr-only" aria-label={t.weekdays[i]} />
                <span className={`${pill} ${doneDays.includes(i) ? 'ring-1 ring-ember' : ''}`}>{d}</span>
              </label>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {(['week', 'always'] as const).map((v) => (
              <label key={v}>
                <input type="radio" name="scope" value={v} defaultChecked={v === 'week'} className="peer sr-only" />
                <span className={pill}>{v === 'week' ? wk.thisWeek : wk.always}</span>
              </label>
            ))}
          </div>
          <button className="mt-3 h-11 w-full rounded-xl bg-ember text-sm font-black text-ink hover:bg-ember-2">{wk.save}</button>
        </form>
      </section>
    </AppShell>
  );
}
