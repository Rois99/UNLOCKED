import { notFound } from 'next/navigation';
import { BackLink } from '@/components/app/AppShell';
import { CheckIcon } from '@/components/ui/icons';
import Reveal from '@/components/ui/Reveal';
import { requireUserId } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { loadGoals, isReady } from '@/lib/training/goals';
import { daysUntil, loadAttempts } from '@/lib/training/attempts';
import { isoDate, loadWeekPlan } from '@/lib/training/history';
import { loadContent } from '@/lib/training/plan';
import { nextAttemptAllowed } from '@/lib/training/rules';
import { cancelAttempt, logAttempt, scheduleAttempt } from '../actions';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

export default async function AttemptPage({ params }: { params: Promise<{ goalId: string }> }) {
  const { goalId } = await params;
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const a = t.attempt;

  const [goals, attempts, plan, { exById }] = await Promise.all([
    loadGoals(userId, locale), loadAttempts(userId), loadWeekPlan(userId), loadContent(),
  ]);
  const goal = goals.find((g) => g.id === goalId);
  if (!goal || !goal.exerciseId || !goal.target) notFound();

  const open = attempts.find((x) => x.userGoalId === goal.id && x.status === 'scheduled');
  const past = attempts.filter((x) => x.userGoalId === goal.id && (x.status === 'passed' || x.status === 'failed'));
  const now = new Date();
  const days = open ? daysUntil(open.scheduledDate, now) : null;
  const isToday = days !== null && days <= 0;

  // One attempt per exercise every two weeks: the last finished one sets the earliest day.
  const lastDone = attempts.find((x) => x.exerciseId === goal.exerciseId && (x.status === 'passed' || x.status === 'failed'));
  const earliestIso = nextAttemptAllowed(lastDone?.scheduledDate ?? null);
  const earliest = earliestIso && earliestIso > isoDate(now) ? new Date(`${earliestIso}T12:00:00`) : null;
  const minDate = earliest ?? now;

  // Suggest the next training day at least a week away (time to taper), and not before the earliest day.
  const suggest = (() => {
    const from = Math.max(now.getTime() + 7 * 86_400_000, minDate.getTime());
    for (let k = 0; k < 14; k++) {
      const d = new Date(from + k * 86_400_000);
      if (plan.days.length === 0 || plan.days.includes(d.getDay() as never)) return d;
    }
    return new Date(from);
  })();
  const dayName = (d: Date) => t.weekdays[d.getDay()];
  const fmt = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale === 'he' ? 'he-IL' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'numeric' });

  const ex = exById.get(goal.exerciseId);
  const standard = ((locale === 'he' && ex?.standard_he) || ex?.standard || '')
    .split(/[,،;]/).map((s) => s.trim()).filter(Boolean);
  const checks = standard.length > 0 ? standard : [...a.standardFallback];

  const schedule = scheduleAttempt.bind(null, goal.id);
  const log      = logAttempt.bind(null, goal.id);
  const cancel   = cancelAttempt.bind(null, goal.id);

  return (
    <div className="min-h-dvh bg-ink">
      <main className="mx-auto max-w-[480px] pb-[calc(120px+env(safe-area-inset-bottom))]">
        <header className="px-[18px] pt-2.5"><BackLink href="/today">{a.back}</BackLink></header>

        <section className="mx-[18px] mt-2 rounded-[20px] border border-gold-line bg-gold-bg px-[18px] py-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold tracking-[.08em] text-gold">{a.tag}</span>
            {open && <span className="text-xs text-gold-soft">{a.when(fmt(open.scheduledDate), Math.max(0, days ?? 0))}</span>}
          </div>
          <h1 className="mt-2 text-[34px] font-black leading-[1.05]">{a.title(goal.target, goal.exerciseName)}</h1>
          <div className="mt-1.5 text-sm text-gold-pale">
            {goal.kind === 'trophy' && goal.skillName ? a.promise(goal.skillName) : a.promisePersonal}
          </div>
          {!open && earliest && (
            <div className="mt-3 rounded-xl bg-ink/40 px-3 py-2 text-xs leading-normal text-gold-soft">{t.attempt2.gap(fmt(isoDate(earliest)))}</div>
          )}
          {!open && !isReady(goal) && (
            <div className="mt-3 rounded-xl bg-ink/40 px-3 py-2 text-xs leading-normal text-gold-soft">{a.notReady(goal.best ?? 0, goal.target)}</div>
          )}
        </section>

        {isToday ? (
          <section className="mx-[18px] mt-5 rounded-2xl border border-gold-line bg-surface p-4">
            <h2 className="text-base font-extrabold">{a.logTitle}</h2>
            <p className="mt-1 text-[13px] text-muted">{a.logBody}</p>
            <form action={log} className="mt-3 flex gap-2">
              <input name="value" type="number" inputMode="numeric" min={0} max={999} required defaultValue={goal.target}
                aria-label={a.logTitle}
                className="num h-14 w-28 rounded-xl border border-line-2 bg-ink text-center text-2xl text-paper focus:border-gold focus:outline-none" />
              <button type="submit" className="h-14 flex-1 rounded-2xl bg-gold text-base font-black text-gold-ink">{a.logSave}</button>
            </form>
          </section>
        ) : (
          <section className="mx-[18px] mt-5">
            <h2 className="mb-2.5 text-sm font-extrabold">{a.prepTitle}</h2>
            <ol className="relative ps-[30px]">
              <span className="absolute inset-y-2 start-[9px] w-0.5 bg-line-2" aria-hidden />
              {a.prep.map(([title, body], i) => {
                const last = i === a.prep.length - 1;
                return (
                  <li key={title} className={`relative ${last ? '' : 'pb-3'}`}>
                    <span aria-hidden className={`absolute -start-[30px] top-0.5 size-5 rounded-full ${
                      i === 0 ? 'bg-paper' : last ? 'bg-gold' : 'border-2 border-paper bg-surface'}`} />
                    <div className={`text-sm font-bold ${last ? 'text-gold' : ''}`}>{title}</div>
                    <div className="text-xs text-muted">{body}</div>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        <section className="mx-[18px] mt-[18px] rounded-2xl border border-line bg-surface p-3.5">
          <h2 className="text-sm font-extrabold">{a.standardTitle}</h2>
          <ul className="mt-2 flex flex-col gap-1.5 text-[13px] text-soft">
            {checks.map((c) => (
              <li key={c} className="flex gap-2"><CheckIcon width={2.6} className="mt-0.5 flex-none text-gold" />{c}</li>
            ))}
          </ul>
        </section>

        <p className="mx-[18px] mt-3.5 text-[13px] leading-normal text-muted">{a.notFailure(goal.target)}</p>

        {past.length > 0 && (
          <section className="mx-[18px] mt-4">
            <h2 className="text-sm font-extrabold">{a.past}</h2>
            <ul className="mt-2 divide-y divide-line rounded-2xl border border-line bg-surface px-3.5">
              {past.map((x) => (
                <li key={x.id} className="flex items-center justify-between py-2.5 text-[13px]">
                  <span className="text-muted">{fmt(x.scheduledDate)}</span>
                  <span className={`num ${x.status === 'passed' ? 'text-gold' : ''}`}>{x.result} / {x.target}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!isToday && (
          <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-ink via-ink to-transparent pt-6" style={{ paddingBottom: 'calc(22px + env(safe-area-inset-bottom, 0px))' }}>
            <div className="mx-auto flex max-w-[480px] flex-wrap gap-2 px-[18px]">
              {open ? (
                <form action={cancel} className="flex-1">
                  <button type="submit" className="h-14 w-full rounded-2xl border border-gold-line text-sm font-bold text-gold">{a.cancel}</button>
                </form>
              ) : (
                <form action={schedule} className="flex-1">
                  <input type="hidden" name="date" value={isoDate(suggest)} />
                  <button type="submit" className="h-14 w-full rounded-2xl bg-gold text-base font-black text-gold-ink">{a.schedule(dayName(suggest))}</button>
                </form>
              )}
              <Reveal label={open ? a.reschedule : a.otherDay}
                buttonClass="h-14 w-[120px] rounded-2xl border border-gold-line text-sm font-bold text-gold">
                <form action={schedule} className="flex gap-2 rounded-2xl border border-gold-line bg-gold-bg p-2.5">
                  <input type="date" name="date" required min={isoDate(minDate)} max={isoDate(new Date(now.getTime() + 60 * 86_400_000))}
                    defaultValue={open?.scheduledDate ?? isoDate(suggest)} aria-label={a.pickDate}
                    className="h-12 min-w-0 flex-1 rounded-xl border border-gold-line bg-ink px-3 text-paper [color-scheme:dark]" />
                  <button type="submit" className="h-12 rounded-xl bg-gold px-4 text-sm font-black text-gold-ink">{a.setDate}</button>
                </form>
              </Reveal>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
