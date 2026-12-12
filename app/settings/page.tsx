import Link from 'next/link';
import AppShell, { BackLink } from '@/components/app/AppShell';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { isLocale } from '@/lib/i18n/dictionaries';
import { EQUIPMENT_KEYS, SESSION_MINUTES } from '@/lib/onboarding';
import { questionsFor } from '@/lib/training/supersets';
import { DUMBBELL_SIZES, KETTLEBELL_SIZES } from '@/lib/training/loads';
import type { BodyArea, Visibility } from '@/types';
import LanguageSwitch from './LanguageSwitch';
import SoundSwitch from './SoundSwitch';
import {
  addPlace, deletePlace, freezeArea, makeDefaultPlace, releaseArea, savePlace, savePrivacy, saveSchedule,
  setImprovementConsent, signOut,
} from './actions';
import { loadPlaces } from '@/lib/training/location';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

const card = 'mx-[18px] mt-3 rounded-[20px] border border-line bg-surface p-4';
const check = 'peer sr-only';
const pill = 'flex h-11 cursor-pointer items-center justify-center rounded-[10px] border border-line-2 text-[13px] text-soft peer-checked:border-paper peer-checked:bg-paper peer-checked:font-extrabold peer-checked:text-ink peer-focus-visible:outline-2 peer-focus-visible:outline-ember-2';
const saveBtn = 'mt-3 h-11 w-full rounded-xl bg-ember text-sm font-black text-ink hover:bg-ember-2';

export default async function SettingsPage() {
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const ts = t.settingsPage, sm = t.settingsMore;

  const [{ data: profile }, { data: schedule }, places, { data: frozen }, { data: privacy }, { data: consents }] = await Promise.all([
    supabaseAdmin.from('profiles').select('language').eq('id', userId).single(),
    supabaseAdmin.from('user_schedules').select('training_days, session_minutes').eq('user_id', userId).maybeSingle(),
    loadPlaces(userId),
    supabaseAdmin.from('frozen_areas').select('area, frozen_at').eq('user_id', userId).is('released_at', null),
    supabaseAdmin.from('privacy_settings').select('*').eq('user_id', userId).maybeSingle(),
    supabaseAdmin.from('consents').select('improvement_consent_at, improvement_consent_revoked_at').eq('user_id', userId).maybeSingle(),
  ]);
  const pl = t.places, pv = t.privacy;
  const improving = !!consents?.improvement_consent_at && !consents.improvement_consent_revoked_at;
  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(locale === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'numeric', year: '2-digit' });
  const saved = isLocale(profile?.language) ? profile.language : locale;
  const days = (schedule?.training_days ?? []) as number[];
  const minutes = (schedule?.session_minutes as number | undefined) ?? 45;
  const frozenAreas = (frozen ?? []).map((f) => f.area as BodyArea);
  const frozenSince = new Map((frozen ?? []).map((f) => [f.area as string, f.frozen_at as string]));
  const freeAreas = (Object.keys(t.areas) as BodyArea[]).filter((a) => !frozenAreas.includes(a));

  return (
    <AppShell active="profile" nav={t.nav}>
      <header className="px-[18px] pt-2.5">
        <BackLink href="/profile">{ts.back}</BackLink>
        <h1 className="mt-1 text-4xl font-black leading-none">{ts.title}</h1>
      </header>

      <Link href="/style" className={`${card} flex items-center justify-between gap-3 hover:border-line-2`}>
        <span>
          <span className="block text-base font-extrabold">{t.styles.page.title}</span>
          <span className="mt-0.5 block text-xs text-muted">{t.styles.page.goalSub}</span>
        </span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9A9893" strokeWidth="2" strokeLinecap="round" aria-hidden className="flex-none ltr:rotate-180"><path d="m15 6-6 6 6 6" /></svg>
      </Link>

      <section className={card}>
        <h2 className="text-base font-extrabold">{sm.scheduleTitle}</h2>
        <p className="mt-0.5 text-xs text-muted">{sm.scheduleBody}</p>
        <form action={saveSchedule}>
          <div className="mt-3 grid grid-cols-7 gap-1.5">
            {t.weekdaysShort.map((d, i) => (
              <label key={i}>
                <input type="checkbox" name="day" value={i} defaultChecked={days.includes(i)} className={check} aria-label={t.weekdays[i]} />
                <span className={pill}>{d}</span>
              </label>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">{sm.minutes}</p>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {SESSION_MINUTES.map((m) => (
              <label key={m}>
                <input type="radio" name="minutes" value={m} defaultChecked={m === minutes} className={check} />
                <span className={pill}>{m}</span>
              </label>
            ))}
          </div>
          <button className={saveBtn}>{sm.save}</button>
        </form>
      </section>

      <section className={card} id="places">
        <h2 className="text-base font-extrabold">{pl.title}</h2>
        <p className="mt-0.5 text-xs text-muted">{pl.body}</p>
        <ul className="mt-3 space-y-2">
          {places.map((p) => (
            <li key={p.id}>
              <details className="group rounded-xl border border-line-2 bg-ink/40">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">{p.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {p.equipment.length > 0 ? p.equipment.map((e) => t.equipment[e] ?? e).join(' · ') : pl.noEquipment}
                    </span>
                  </span>
                  {p.isDefault && <span className="flex-none rounded-md bg-paper px-2 py-0.5 text-[11px] font-extrabold text-ink">{pl.default}</span>}
                </summary>
                <div className="border-t border-line px-3 pb-3">
                  <form action={savePlace.bind(null, p.id)}>
                    <label className="mt-3 block text-xs text-muted" htmlFor={`name-${p.id}`}>{pl.name}</label>
                    <input id={`name-${p.id}`} name="name" defaultValue={p.name} required maxLength={40}
                      className="mt-1 h-11 w-full rounded-xl border border-line-2 bg-ink px-3 text-sm text-paper" />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {EQUIPMENT_KEYS.map((e) => (
                        <label key={e}>
                          <input type="checkbox" name="equipment" value={e} defaultChecked={p.equipment.includes(e)} className={check} />
                          <span className={`${pill} px-3`}>{t.equipment[e]}</span>
                        </label>
                      ))}
                    </div>
                    <input type="hidden" name="weights" value="1" />
                    <details className="mt-3 rounded-xl border border-line-2 px-3 py-2" open={p.equipment.includes('dumbbells') && p.dumbbells.length === 0}>
                      <summary className="cursor-pointer text-[13px] font-bold">
                        {t.styles.owned.title}
                        {p.dumbbells.length > 0 && <span className="ms-1.5 font-normal text-muted">{p.dumbbells.join(' · ')} {t.styles.runner.kg}</span>}
                      </summary>
                      <p className="mt-1 text-xs text-muted">{t.styles.owned.body}</p>
                      <p className="mt-2 text-xs font-bold text-soft">{t.equipment.dumbbells}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {DUMBBELL_SIZES.map((w) => (
                          <label key={w}>
                            <input type="checkbox" name="dkg" value={w} defaultChecked={p.dumbbells.includes(w)} className={check} />
                            <span className={`${pill} min-w-11 px-2 text-[13px]`} dir="ltr">{w}</span>
                          </label>
                        ))}
                      </div>
                      <p className="mt-2 text-xs font-bold text-soft">{t.equipment.kettlebell}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {KETTLEBELL_SIZES.map((w) => (
                          <label key={w}>
                            <input type="checkbox" name="kkg" value={w} defaultChecked={p.kettlebells.includes(w)} className={check} />
                            <span className={`${pill} min-w-11 px-2 text-[13px]`} dir="ltr">{w}</span>
                          </label>
                        ))}
                      </div>
                    </details>
                    {questionsFor(p.equipment).length > 0 && (
                      <fieldset className="mt-3">
                        <legend className="text-[13px] font-bold">{t.styles.superset.spotTitle}</legend>
                        <p className="mt-0.5 text-xs text-muted">{t.styles.superset.spotSub}</p>
                        {questionsFor(p.equipment).map((q) => (
                          <div key={q} className="mt-2">
                            <p className="text-xs text-soft">{t.styles.superset.spotAsk[q]}</p>
                            <div className="mt-1 flex gap-1.5">
                              {(['1', '0'] as const).map((v) => (
                                <label key={v}>
                                  <input type="radio" name={`spot_${q}`} value={v} defaultChecked={p.spots[q] === (v === '1')} className={check} />
                                  <span className={`${pill} px-3`}>{v === '1' ? t.styles.superset.near : t.styles.superset.far}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        ))}
                      </fieldset>
                    )}
                    <button className={saveBtn}>{pl.save}</button>
                  </form>
                  {!p.isDefault && (
                    <div className="mt-2 flex gap-2">
                      <form action={makeDefaultPlace.bind(null, p.id)} className="flex-1">
                        <button className="h-10 w-full rounded-lg border border-line-2 text-[13px] font-bold hover:border-line-3">{pl.makeDefault}</button>
                      </form>
                      <form action={deletePlace.bind(null, p.id)}>
                        <button className="h-10 rounded-lg px-3 text-[13px] text-danger hover:bg-ink/40">{pl.remove}</button>
                      </form>
                    </div>
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
        {places.length < 5 ? (
          <details className="mt-2">
            <summary className="flex h-11 cursor-pointer list-none items-center justify-center rounded-xl border border-dashed border-line-3 text-sm font-bold text-soft hover:text-paper">
              + {pl.add}
            </summary>
            <form action={addPlace} className="mt-2 rounded-xl border border-line-2 p-3">
              <label className="block text-xs text-muted" htmlFor="new-place">{pl.addTitle}</label>
              <input id="new-place" name="name" required maxLength={40} placeholder={pl.namePh}
                className="mt-1 h-11 w-full rounded-xl border border-line-2 bg-ink px-3 text-sm text-paper placeholder:text-muted/70" />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {EQUIPMENT_KEYS.map((e) => (
                  <label key={e}>
                    <input type="checkbox" name="equipment" value={e} className={check} />
                    <span className={`${pill} px-3`}>{t.equipment[e]}</span>
                  </label>
                ))}
              </div>
              <button className={saveBtn}>{pl.add}</button>
            </form>
          </details>
        ) : (
          <p className="mt-2 text-xs text-muted">{pl.max}</p>
        )}
      </section>

      <section className={card}>
        <h2 className="text-base font-extrabold">{sm.frozenTitle}</h2>
        <p className="mt-0.5 text-xs text-muted">{sm.frozenBody}</p>
        {frozenAreas.length === 0 ? (
          <p className="mt-3 text-[13px] text-soft">{sm.noneFrozen}</p>
        ) : (
          <ul className="mt-3 space-y-1.5">
            {frozenAreas.map((a) => (
              <li key={a}>
                <details className="rounded-xl border border-dashed border-frozen-line/60 bg-frozen/40">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 py-2">
                    <span className="text-sm text-frozen-line">
                      {t.areas[a]}
                      {frozenSince.get(a) && <span className="ms-2 text-xs text-muted">{t.frozen2.since(fmtDate(frozenSince.get(a)!))}</span>}
                    </span>
                    <span className="h-9 rounded-lg px-3 text-[13px] font-bold leading-9 text-paper">{sm.release}</span>
                  </summary>
                  <div className="border-t border-frozen-line/30 px-3 pb-3 pt-2">
                    <p className="text-xs leading-normal text-soft">{t.frozen2.releaseWarn}</p>
                    <form action={releaseArea.bind(null, a)} className="mt-2">
                      <button className="h-10 w-full rounded-lg bg-paper text-[13px] font-extrabold text-ink">{t.frozen2.confirm}</button>
                    </form>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
        {freeAreas.length > 0 && (
          <form action={freezeArea} className="mt-3 flex gap-2">
            <select name="area" aria-label={sm.freeze} className="h-11 min-w-0 flex-1 rounded-xl border border-line-2 bg-ink px-3 text-sm text-paper">
              {freeAreas.map((a) => <option key={a} value={a}>{t.areas[a]}</option>)}
            </select>
            <button className="h-11 rounded-xl border border-line-2 px-4 text-sm font-bold hover:border-line-3">{sm.freeze}</button>
          </form>
        )}
      </section>

      <section className={card} id="privacy">
        <h2 className="text-base font-extrabold">{pv.title}</h2>
        <p className="mt-0.5 text-xs text-muted">{pv.body}</p>
        <form action={savePrivacy}>
          <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl border border-line-2 p-3">
            <input type="checkbox" name="training_only" defaultChecked={privacy?.training_only ?? false} className="mt-1 size-4 accent-ember" />
            <span>
              <span className="block text-sm font-bold">{pv.trainingOnly}</span>
              <span className="block text-xs text-muted">{pv.trainingOnlyBody}</span>
            </span>
          </label>
          {([
            ['trophies', pv.trophies, (privacy?.trophies_visibility ?? 'everyone') as Visibility],
            ['measurements', pv.measurements, (privacy?.measurements_visibility ?? 'only_me') as Visibility],
            ['videos', pv.videos, (privacy?.videos_visibility ?? 'only_me') as Visibility],
          ] as const).map(([name, label, value]) => (
            <div key={name} className="mt-3">
              <p className="text-xs text-muted">{label}</p>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {(['everyone', 'friends', 'only_me'] as const).map((v) => (
                  <label key={v}>
                    <input type="radio" name={name} value={v} defaultChecked={value === v} className={check} />
                    <span className={`${pill} px-1 text-center text-xs`}>{pv.levels[v]}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}
          <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl border border-line-2 p-3">
            <input type="checkbox" name="live" defaultChecked={privacy?.show_live_to_friends ?? false} className="mt-1 size-4 accent-ember" />
            <span>
              <span className="block text-sm font-bold">{pv.live}</span>
              <span className="block text-xs text-muted">{pv.liveBody}</span>
            </span>
          </label>
          <button className={saveBtn}>{pv.save}</button>
        </form>
        <div className="mt-4 border-t border-line pt-3">
          <h3 className="text-sm font-bold">{pv.improveTitle}</h3>
          <p className="mt-0.5 text-xs leading-normal text-muted">{improving ? pv.improveOn : pv.improveOff}</p>
          <form action={setImprovementConsent.bind(null, !improving)}>
            <button className={`mt-2 h-10 w-full rounded-lg text-[13px] font-bold ${improving ? 'border border-line-2 text-soft' : 'bg-paper text-ink'}`}>
              {improving ? pv.turnOff : pv.turnOn}
            </button>
          </form>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-base font-extrabold">{ts.language}</h2>
        <p className="mt-0.5 text-xs text-muted">{ts.languageHelp}</p>
        <div className="mt-3">
          <LanguageSwitch userId={userId} current={saved} labels={{ he: ts.hebrew, en: ts.english, error: ts.error }} />
        </div>
      </section>

      <section className={card}>
        <h2 className="text-base font-extrabold">{t.sound.title}</h2>
        <p className="mt-0.5 text-xs text-muted">{t.sound.body}</p>
        <SoundSwitch labels={{ on: t.sound.on, off: t.sound.off }} />
      </section>

      <form action={signOut} className="mx-[18px] mt-6">
        <button className="h-12 w-full rounded-xl border border-line-2 text-sm text-danger hover:border-line-3">{sm.signOut}</button>
      </form>
    </AppShell>
  );
}
