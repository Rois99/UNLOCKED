import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import ExerciseDemo from '@/components/exercise/ExerciseDemo';
import SlideToStart from '@/components/today/SlideToStart';
import { requireUserId } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { localName } from '@/lib/i18n/dictionaries';
import { demoFor } from '@/lib/exercises/demos';
import { planWorkout } from '@/lib/training/plan';
import { loadPlaces, todaysLocation } from '@/lib/training/location';
import { supersetsReady, todaysSupersets, todaysVariant } from '@/lib/training/prefs';
import { pairExercises, questionsFor, spotQuestion, supersetMinutes } from '@/lib/training/supersets';
import { PER_HAND, STYLES, estimateMinutes, type Variant } from '@/lib/training/styles';
import { clock } from '@/lib/time';
import { startWorkout } from '@/app/workout/actions';
import { pickSupersets, pickVariant, saveBodyWeight, saveSpot } from '../actions';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

/**
 * Today's workout in full before it starts, and the other workouts the app
 * built for today: one per style (weights and mixed only where there are
 * weights) and the week's Tabata, marked recommended. Picking one keeps it
 * for the rest of today; the Today card follows.
 */
export default async function TodayPlanPage() {
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const s = t.styles, p = s.preview;
  const [locationId, picked] = await Promise.all([todaysLocation(userId), todaysVariant()]);
  const exName = (ex: { name: string; name_he?: string | null }) => localName(ex, locale);
  const base = { locationId, styleTexts: s.plan };

  const current = await planWorkout(userId, t.planTexts, exName, { ...base, variant: picked });
  const offered: Variant[] = [
    'calisthenics',
    ...(current.weightsHere ? (['gym', 'mixed'] as const) : []),
    ...(current.v2 ? (['tabata'] as const) : []),
  ];
  // Every other option, built the same way.
  const others = await Promise.all(offered.map((v) => (v === current.variant ? current : planWorkout(userId, t.planTexts, exName, { ...base, variant: v }))));
  const plans = new Map(offered.map((v, i) => [v, others[i]]));

  const minutesOf = (plan: typeof current) => estimateMinutes(plan.rows.map((r) => ({
    sets: r.sets, planned: r.planned, rest: r.stage.rest_seconds, measure: r.exercise.measure_type, tabata: r.role === 'tabata',
  })));
  const loseWeight = current.bodyGoal === 'lose_weight';

  // Supersets: pairs of different muscles (opposing ones first), one rest per pair.
  const [ssReady, ssOn] = await Promise.all([supersetsReady(), todaysSupersets()]);
  const rowKey = (i: number) => String(i);
  // The bar and the weights may be far apart: asked once per place (Roi).
  const place = (await loadPlaces(userId)).find((pl) => (locationId ? pl.id === locationId : pl.isDefault)) ?? null;
  const pairItems = current.rows.map((r, i) => ({
    id: rowKey(i), muscle: r.exercise.primary_muscle, secondary: r.exercise.secondary_muscles ?? [], tabata: r.role === 'tabata', equipment: r.exercise.equipment,
  }));
  const tabataDay = current.variant === 'tabata';
  const spots = place?.spots ?? {};
  const partner = tabataDay ? new Map<string, string>() : pairExercises(pairItems, spots);
  // Supersets at a place not set up yet: its near/far questions, one at a
  // time (all that its equipment raises, then any today's pairs still need).
  const placeQs = place ? questionsFor(place.equipment) : [];
  const openQs = placeQs.filter((q) => spots[q] === undefined);
  const askQ = ssReady && !tabataDay && place ? (openQs[0] ?? spotQuestion(pairItems, spots)) : null;
  const askStations = askQ !== null;
  const canSuperset = ssReady && partner.size > 0;
  const showSuperset = canSuperset || askStations;
  const workOf = (r: (typeof current.rows)[number]) => (r.exercise.measure_type.startsWith('seconds') ? r.planned : r.planned * 3) * (r.exercise.measure_type.endsWith('per_side') ? 2 : 1);
  const ssMinutes = supersetMinutes(current.rows.map((r, i) => ({ id: rowKey(i), sets: r.sets, work: workOf(r), rest: r.stage.rest_seconds })), partner);
  const plainMinutes = minutesOf(current);
  const useSs = canSuperset && ssOn;
  // Picked but no pair yet (waiting on the stations answer): still shown as picked.
  const ssPressed = canSuperset ? useSs : ssOn;
  // Letters for the pairs: A1 / A2, B1 / B2 …
  const pairTag = new Map<string, string>();
  let letter = 0;
  current.rows.forEach((_, i) => {
    const k = rowKey(i), p = partner.get(k);
    if (!p || pairTag.has(k)) return;
    const L = String.fromCharCode(65 + letter++);
    pairTag.set(k, `${L}1`); pairTag.set(p, `${L}2`);
  });

  return (
    <AppShell active="today" nav={t.nav}>
      <header className="flex items-center gap-2 px-[18px] pt-4">
        <Link href="/today" aria-label={p.back} className="flex size-11 items-center justify-center rounded-xl bg-surface hover:bg-raised">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className="ltr:rotate-180"><path d="m9 6 6 6-6 6" /></svg>
        </Link>
        <h1 className="text-[22px] font-black">{p.title}</h1>
      </header>

      {/* ── The options ───────────────────────────────────────────── */}
      <section className="mx-[18px] mt-4">
        <h2 className="text-sm font-extrabold">{p.choose}</h2>
        <p className="mt-0.5 text-xs text-muted">{p.chooseSub}</p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {offered.map((v) => {
            const plan = plans.get(v)!;
            const on = v === current.variant;
            const tabata = v === 'tabata';
            const closed = tabata && !current.tabataAvailable;
            return (
              <form key={v} action={pickVariant}>
                <input type="hidden" name="variant" value={v} />
                <button type="submit" disabled={closed} aria-pressed={on}
                  className={`press relative flex h-full min-h-[96px] w-full flex-col items-start rounded-2xl border p-3 text-start disabled:opacity-50 ${
                    on ? 'border-ember bg-ember-bg' : tabata ? 'border-gold-line bg-gold-bg' : 'border-line bg-surface hover:border-line-2'}`}>
                  <span className="flex w-full items-center justify-between gap-1">
                    <span className="text-[15px] font-black">{s.names[v]}</span>
                    {tabata && !closed && <span className="rounded-md bg-gold px-1.5 py-0.5 text-[10px] font-black text-ink">{s.recommended}</span>}
                  </span>
                  <span className="mt-1 text-[11px] leading-snug text-soft">{s.blurbs[v]}</span>
                  <span className="mt-auto pt-1.5 text-[11px] font-bold text-muted">
                    {closed ? s.tabataDone
                      : tabata ? `${s.onceAWeek} · ${p.minutes(minutesOf(plan))}${loseWeight ? ` · ${s.recommendedForYou}` : ''}`
                      : `${p.exercises(plan.rows.length)} · ${p.minutes(minutesOf(plan))}`}
                  </span>
                </button>
              </form>
            );
          })}
        </div>
        {!current.weightsHere && current.v2 && (
          <Link href="/settings#places" className="mt-2 block rounded-xl border border-line-2 bg-surface px-3.5 py-2.5 text-xs leading-normal text-soft hover:border-line-3">
            {p.noWeights}
          </Link>
        )}
      </section>

      {/* ── The chosen workout in full ────────────────────────────── */}
      <section className="mx-[18px] mt-4 rounded-[22px] border border-line bg-surface p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-lg font-black">{s.names[current.variant]}</h2>
          <span className="text-xs text-muted">{p.exercises(current.rows.length)} · {p.minutes(minutesOf(current))}</span>
        </div>
        {'day' in current && current.day && (
          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-soft">
            <span className="rounded-md bg-ember px-1.5 py-0.5 text-[11px] font-extrabold text-ink">{s.split.days[current.day]}{'day2' in current && current.day2 ? ` + ${s.split.days[current.day2]}` : ''}</span>
            {s.split.dayNote}
            <Link href="/style" className="font-bold text-ember-2">{s.split.names[current.splitPref]}</Link>
          </p>
        )}
        {current.explanation && <p className="mt-1 text-xs leading-normal text-soft">{current.explanation}</p>}
        {current.rows.some((r) => r.weight != null) && (
          <p className="mt-1.5 text-xs leading-normal text-muted">
            {s.body.from(current.bodyKg)}{!current.ownedListed && <> <Link href="/settings#places" className="font-bold text-ember-2">{s.body.noOwned}</Link></>}
          </p>
        )}
        {current.rows.some((r) => r.weight != null) && !current.bodyKnown && (
          <form action={saveBodyWeight} className="mt-2.5 rounded-2xl border border-ember-line bg-ember-bg p-3">
            <label htmlFor="kg" className="block text-sm font-extrabold">{s.body.title}</label>
            <p className="mt-0.5 text-xs text-soft">{s.body.body}</p>
            <div className="mt-2 flex gap-2">
              <input id="kg" name="kg" type="number" inputMode="decimal" min={30} max={250} step={0.5} required placeholder="75" dir="ltr"
                className="h-11 w-24 rounded-xl border border-line-2 bg-ink px-3 text-base text-paper" />
              <span className="flex items-center text-sm text-muted">{s.body.kg}</span>
              <button className="ms-auto h-11 rounded-xl bg-ember px-4 text-sm font-black text-ink">{s.body.save}</button>
            </div>
          </form>
        )}
        {current.rows.length === 0 && <p className="mt-3 text-sm text-muted">{p.empty}</p>}
        <ol className="mt-3 space-y-2">
          {current.rows.map((r, i) => {
            const unit = t.workout.unit[r.exercise.measure_type];
            const value = r.role === 'tabata' ? `${r.planned}″ / ${r.stage.rest_seconds}″` : `${r.planned} ${unit}`;
            return (
              <li key={`${r.exercise.id}:${i}`}>
                <Link href={`/exercises/${r.exercise.id}`} className="flex items-center gap-3 rounded-2xl border border-line-2 bg-ink/40 p-2 hover:border-line-3">
                  <span className="size-[52px] flex-none overflow-hidden rounded-[14px] bg-[#1C1D21]">
                    <ExerciseDemo demo={demoFor(r.exercise.id, { primary: r.exercise.primary_muscle, measure: r.exercise.measure_type })}
                      label={exName(r.exercise)} size="sm" className="size-[52px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      {useSs && pairTag.has(rowKey(i)) && <span className="flex-none rounded-md bg-ember px-1.5 py-0.5 text-[10px] font-black text-ink">{pairTag.get(rowKey(i))}</span>}
                      <span className="truncate text-sm font-extrabold">{exName(r.exercise)}</span>
                      <span className={`flex-none rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        r.role === 'main' ? 'bg-ember-bg text-ember-2' : r.role === 'tabata' ? 'bg-gold-bg text-gold' : 'bg-raised text-muted'}`}>
                        {p.roles[r.role]}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs text-soft" dir="auto">
                      {p.setsOf(r.sets, value)}
                      {r.weight != null && ` · ${p.kg(r.weight)}${PER_HAND.has(r.exercise.id) ? ` ${p.perHand}` : ''}`}
                      {r.role !== 'tabata' && ` · ${p.rest(clock(r.stage.rest_seconds))}`}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
        {showSuperset && (
          <div className="mt-3">
            <h3 className="text-sm font-extrabold">{s.superset.title}</h3>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {([false, true] as const).map((on) => (
                <form key={String(on)} action={pickSupersets}>
                  <input type="hidden" name="ss" value={on ? '1' : '0'} />
                  <button type="submit" aria-pressed={ssPressed === on}
                    className={`press flex w-full flex-col items-start rounded-2xl border p-3 text-start ${ssPressed === on ? 'border-ember bg-ember-bg' : 'border-line bg-surface hover:border-line-2'}`}>
                    <span className="text-[15px] font-black">{on ? s.superset.on : s.superset.off}</span>
                    <span className="mt-0.5 text-[11px] text-soft">{p.minutes(on ? ssMinutes : plainMinutes)}</span>
                  </button>
                </form>
              ))}
            </div>
            {askQ && ssOn && place && (
              <div className="mt-2 rounded-2xl border border-ember bg-surface p-3">
                {openQs.length > 0 && placeQs.length > 1 && (
                  <p className="text-[11px] font-bold text-ember-2">{s.superset.spotStep(placeQs.length - openQs.length + 1, placeQs.length, place.name)}</p>
                )}
                <p className="text-[13px] font-bold leading-snug">{s.superset.spotAsk[askQ]}</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {([true, false] as const).map((near) => (
                    <form key={String(near)} action={saveSpot}>
                      <input type="hidden" name="place" value={place.id} />
                      <input type="hidden" name="q" value={askQ} />
                      <input type="hidden" name="near" value={near ? '1' : '0'} />
                      <button type="submit" className="press h-11 w-full rounded-xl border border-line-2 text-[13px] font-bold hover:border-ember">
                        {near ? s.superset.near : s.superset.far}
                      </button>
                    </form>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] leading-snug text-muted">{s.superset.spotWhy(place.name)}</p>
              </div>
            )}
            <p className="mt-1.5 text-[11px] leading-snug text-muted">{s.superset.hint}</p>
          </div>
        )}
        {ssReady && !showSuperset && current.variant !== 'tabata' && current.rows.length > 1 && (
          <p className="mt-3 text-[11px] leading-snug text-muted">{s.superset.none}</p>
        )}
        {current.rows.length > 0 && (
          <SlideToStart action={startWorkout} label={p.start} opened={t.todayCard.opened} aria={t.todayCard.slideAria}
            hidden={{ variant: current.variant, ss: useSs ? '1' : '0' }} />
        )}
      </section>

      <Link href="/style" className="mx-[18px] mt-2 flex h-11 items-center justify-between px-0.5 text-xs font-bold text-muted hover:text-soft">
        <span>{p.styleLink}{current.bodyGoal ? ` · ${s.goals[current.bodyGoal]}` : ''}</span>
        <span>{s.names[STYLES.includes(current.defaultStyle) ? current.defaultStyle : 'calisthenics']}</span>
      </Link>
    </AppShell>
  );
}
