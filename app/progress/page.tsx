import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import Avatar from '@/components/avatar/Avatar';
import Tabs from '@/components/ui/Tabs';
import { FlameIcon, PencilIcon, StarIcon } from '@/components/ui/icons';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { localName, type Dictionary } from '@/lib/i18n/dictionaries';
import { buildSeries, weeklySummary, weekStart } from '@/lib/progress';
import { loadHistory, loadPlannedWeeks, loadWeekPlan, toFinished } from '@/lib/training/history';
import { loadPeriod } from '@/lib/training/period';
import { loadContent } from '@/lib/training/plan';
import { loadGoals } from '@/lib/training/goals';
import { FROZEN_PARTS, muscleLevels, summarize, type LoggedSet, type Muscle } from '@/lib/training/muscles';
import { parseLook } from '@/lib/avatar';
import { workoutsPerWeek } from '@/lib/social/streak';
import type { BodyArea } from '@/types';
import ExercisePanel from './ExercisePanel';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

const DAY_OFFSETS = [0, 3, 6];
/** Groups named first in "got little" lines: the big ones a plan can bring forward. */
const MAJOR: Muscle[] = ['quads', 'hams', 'glutes', 'chest', 'lats', 'delts', 'abs', 'triceps', 'biceps'];

export default async function ProgressPage() {
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const p = t.progressScreen;

  const [history, plan, goals, { exById }, { data: profile }, { data: frozenRows }, period, plannedWeeks] = await Promise.all([
    loadHistory(userId),
    loadWeekPlan(userId),
    loadGoals(userId, locale),
    loadContent(),
    supabaseAdmin.from('profiles').select('avatar').eq('id', userId).maybeSingle(),
    supabaseAdmin.from('frozen_areas').select('area').eq('user_id', userId).is('released_at', null),
    loadPeriod(userId),
    loadPlannedWeeks(userId),
  ]);

  const now = new Date();
  const look = parseLook(profile?.avatar);
  const frozenAreas = (frozenRows ?? []).map((f) => f.area as BodyArea);
  const frozenParts = frozenAreas.flatMap((a) => FROZEN_PARTS[a] ?? []);

  // ── Muscle map ─────────────────────────────────────────────────────────
  const sets: LoggedSet[] = history.flatMap((w) => w.exercises.flatMap((e) => {
    const ex = exById.get(e.exerciseId);
    return ex ? e.sets.map((s) => ({ loggedAt: s.loggedAt, primary: ex.primary_muscle, secondary: ex.secondary_muscles })) : [];
  }));
  const names = (ms: Muscle[]) => listJoin(ms.slice(0, 2).map((m) => p.muscles[m]), locale);
  const mapPanels = DAY_OFFSETS.map((days) => {
    const levels = muscleLevels(sets, new Date(now.getTime() - days * 86_400_000));
    const { worked, idle } = summarize(levels);
    const insight = worked.length === 0
      ? (days === 0 ? p.insightNone : p.insightCold(days))
      : days === 0
        ? p.insightTop(capitalize(names(worked)), capitalize(names(MAJOR.filter((m) => idle.includes(m)))))
        : p.insightPast(days, names(worked));
    return (
      <div key={days}>
        <div className="mt-3.5 grid grid-cols-2 gap-3">
          <figure>
            <Avatar view="front" look={look} levels={levels} frozen={frozenParts} label={t.avatar.front} className="mx-auto max-h-[316px]" />
            <figcaption className="mt-1 text-center text-[11px] text-muted">{p.front}</figcaption>
          </figure>
          <figure>
            <Avatar view="back" look={look} levels={levels} frozen={frozenParts} label={t.avatar.backView} className="mx-auto max-h-[316px]" />
            <figcaption className="mt-1 text-center text-[11px] text-muted">{p.back}</figcaption>
          </figure>
        </div>
        <Legend p={p} frozen={frozenAreas.map((a) => t.areas[a]).join(', ')} />
        <p className="mt-3 rounded-xl bg-ink px-3 py-2.5 text-[13px] leading-normal text-soft">{insight}</p>
      </div>
    );
  });

  // ── This week ──────────────────────────────────────────────────────────
  const finished = toFinished(history);
  const series   = buildSeries(finished);
  const planned  = plan.days.length;
  const week     = weeklySummary(finished, series, plannedWeeks, now, period.frozen);
  const sunday   = weekStart(now).getTime();
  const thisWeek = history.filter((w) => Date.parse(w.finishedAt) >= sunday);
  const setsThisWeek = thisWeek.reduce((n, w) => n + w.exercises.reduce((m, e) => m + e.sets.length, 0), 0);
  const perWeek  = workoutsPerWeek(history, 9, now);   // index 0 = this week

  // ── By exercise: goal exercises first ─────────────────────────────────
  const goalFor = new Map(goals.flatMap((g) => (g.exerciseId && g.target ? [[g.exerciseId, g.target] as const] : [])));
  const order   = goals.map((g) => g.exerciseId);
  const charted = series
    .filter((s) => s.points.length >= 2)
    .sort((a, b) => {
      const ga = order.indexOf(a.exerciseId), gb = order.indexOf(b.exerciseId);
      if (ga !== -1 || gb !== -1) return (ga === -1 ? 99 : ga) - (gb === -1 ? 99 : gb);
      return b.points.length - a.points.length;
    })
    .slice(0, 6);
  const exName = (id: string) => localName(exById.get(id), locale) || id;

  // ── Recent personal bests ─────────────────────────────────────────────
  const recent = series
    .flatMap((s) => s.points.filter((x) => x.isRecord.best).map((x) => ({ id: s.exerciseId, value: x.best, date: x.date })))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 3);
  const ago = (iso: string) => p.ago(Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 86_400_000)));

  return (
    <AppShell active="progress" nav={t.nav}>
      <header className="flex items-end justify-between px-[18px] pt-[22px]">
        <h1 className="text-4xl font-black leading-none">{p.title}</h1>
        {week.streak > 0 && (
          <span className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-soft">{p.weekOf(week.streak)}</span>
        )}
      </header>

      {history.length === 0 && (
        <section className="mx-[18px] mt-[18px] rounded-[20px] border border-dashed border-line-2 p-5 text-center">
          <p className="text-sm font-bold">{p.moreWorkouts(2)}</p>
          <p className="mt-1 text-[13px] text-muted">{p.trendBody}</p>
        </section>
      )}

      {/* ── Muscle map ───────────────────────────────────────────── */}
      <section className="mx-[18px] mt-[18px] rounded-[20px] border border-line bg-surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold">{p.recentTitle}</h2>
            <div className="mt-0.5 text-xs text-muted">{p.recentSub}</div>
          </div>
          <Link href="/profile/avatar" className="flex h-8 flex-none items-center gap-[5px] rounded-[9px] border border-line-2 px-2.5 text-xs font-bold text-paper hover:border-line-3">
            <PencilIcon />{p.editAvatar}
          </Link>
        </div>
        <div className="mt-3.5">
          <Tabs label={p.recentTitle} labels={[...p.days]} panels={mapPanels} />
        </div>
      </section>

      {/* ── This week ────────────────────────────────────────────── */}
      <section className="mx-[18px] mt-3 rounded-[20px] border border-line bg-surface p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-extrabold">{p.weekTitle}</h2>
          <span className="text-xs text-muted">{t.weekdaysShort[0]}–{t.weekdaysShort[now.getDay()]}</span>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2 text-center">
          <Big value={planned > 0 ? `${week.thisWeek.workouts}/${planned}` : `${week.thisWeek.workouts}`} label={p.workouts} />
          <Big value={setsThisWeek} label={p.sets} />
          <Big value={week.thisWeek.volume} label={p.reps} />
          <Big value={week.thisWeek.minutes} label={p.minutes} />
        </div>
        <div className="mt-3.5 flex items-center gap-2.5 border-t border-line pt-3">
          <FlameIcon size={18} className="flex-none text-ember" />
          <span className="whitespace-nowrap text-[13px] font-bold">{p.streak(week.streak)}</span>
          <div className="grid flex-1 grid-cols-9 gap-[3px]" aria-hidden>
            {[...perWeek].reverse().map((n, i) => {
              const current = i === perWeek.length - 1;
              const met = planned > 0 && n >= planned;
              return <i key={i} className={`h-2 rounded-[2px] ${met ? 'bg-ember' : current ? 'border-[1.5px] border-ember' : 'bg-line-2'}`} />;
            })}
          </div>
        </div>
      </section>

      {/* ── By exercise ──────────────────────────────────────────── */}
      {charted.length > 0 && (
        <section className="mx-[18px] mt-3 rounded-[20px] border border-line bg-surface p-4">
          <h2 className="mb-3 text-base font-extrabold">{p.byExercise}</h2>
          <Tabs variant="chips" label={p.byExercise}
            labels={charted.map((s) => exName(s.exerciseId))}
            panels={charted.map((s) => (
              <ExercisePanel key={s.exerciseId} name={exName(s.exerciseId)} points={s.points}
                goal={goalFor.get(s.exerciseId) ?? null} p={p} now={now.getTime()} />
            ))} />
        </section>
      )}

      {/* ── Recent bests ─────────────────────────────────────────── */}
      <section className="mx-[18px] mt-3 rounded-[20px] border border-line bg-surface p-4">
        <h2 className="text-base font-extrabold">{p.recentPrs}</h2>
        {recent.length === 0 ? (
          <p className="pt-3 text-[13px] text-muted">{p.noPrs}</p>
        ) : recent.map((r, i) => (
          <div key={`${r.id}-${r.date}`} className={`flex items-center gap-3 py-3 ${i < recent.length - 1 ? 'border-b border-line' : 'pb-0'}`}>
            <StarIcon className="text-gold" />
            <span className="flex-1 text-sm font-bold">{exName(r.id)}</span>
            <span className="num text-[15px]">{r.value}</span>
            <span className="w-16 text-end text-xs text-muted">{ago(r.date)}</span>
          </div>
        ))}
      </section>
    </AppShell>
  );
}

function Big({ value, label }: { value: number | string; label: string }) {
  return (
    <div>
      <div className="num text-[22px]">{value}</div>
      <div className="text-[11px] text-muted">{label}</div>
    </div>
  );
}

function Legend({ p, frozen }: { p: Dictionary['progressScreen']; frozen: string }) {
  return (
    <>
      <div className="mt-3.5 flex items-center gap-2.5 text-[11px] text-muted">
        <span>{p.rest}</span>
        <div className="flex h-2 flex-1 overflow-hidden rounded" aria-hidden>
          <i className="flex-1 bg-[#34353B]" /><i className="flex-1 bg-[#5C3517]" /><i className="flex-1 bg-[#9A4818]" /><i className="flex-1 bg-[#DD611C]" /><i className="flex-1 bg-[#FF8A3D]" />
        </div>
        <span>{p.workedToday}</span>
      </div>
      {frozen && (
        <div className="mt-2 flex items-center gap-2 text-[11px] text-muted">
          <span className="h-2.5 w-3.5 rounded-[3px] border border-dashed border-frozen-line bg-frozen" />{p.frozen(frozen)}
        </div>
      )}
    </>
  );
}

function listJoin(items: string[], locale: string): string {
  if (items.length <= 1) return items[0] ?? '';
  return locale === 'he' ? `${items[0]} ו${items[1]}` : `${items[0]} and ${items[1]}`;
}

function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
