import AppShell, { BackLink } from '@/components/app/AppShell';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { isLocale } from '@/lib/i18n/dictionaries';
import { EQUIPMENT_KEYS, SESSION_MINUTES } from '@/lib/onboarding';
import type { BodyArea } from '@/types';
import LanguageSwitch from './LanguageSwitch';
import { freezeArea, releaseArea, saveEquipment, saveSchedule, signOut } from './actions';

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

  const [{ data: profile }, { data: schedule }, { data: location }, { data: frozen }] = await Promise.all([
    supabaseAdmin.from('profiles').select('language').eq('id', userId).single(),
    supabaseAdmin.from('user_schedules').select('training_days, session_minutes').eq('user_id', userId).maybeSingle(),
    supabaseAdmin.from('training_locations').select('name, equipment').eq('user_id', userId).eq('is_default', true).maybeSingle(),
    supabaseAdmin.from('frozen_areas').select('area').eq('user_id', userId).is('released_at', null),
  ]);
  const saved = isLocale(profile?.language) ? profile.language : locale;
  const days = (schedule?.training_days ?? []) as number[];
  const minutes = (schedule?.session_minutes as number | undefined) ?? 45;
  const equipment = (location?.equipment ?? []) as string[];
  const frozenAreas = (frozen ?? []).map((f) => f.area as BodyArea);
  const freeAreas = (Object.keys(t.areas) as BodyArea[]).filter((a) => !frozenAreas.includes(a));

  return (
    <AppShell active="profile" nav={t.nav}>
      <header className="px-[18px] pt-2.5">
        <BackLink href="/profile">{ts.back}</BackLink>
        <h1 className="mt-1 text-4xl font-black leading-none">{ts.title}</h1>
      </header>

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

      <section className={card}>
        <h2 className="text-base font-extrabold">{sm.locationTitle}</h2>
        <form action={saveEquipment}>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {EQUIPMENT_KEYS.map((e) => (
              <label key={e}>
                <input type="checkbox" name="equipment" value={e} defaultChecked={equipment.includes(e)} className={check} />
                <span className={`${pill} px-3`}>{t.equipment[e]}</span>
              </label>
            ))}
          </div>
          <button className={saveBtn}>{sm.save}</button>
        </form>
      </section>

      <section className={card}>
        <h2 className="text-base font-extrabold">{sm.frozenTitle}</h2>
        <p className="mt-0.5 text-xs text-muted">{sm.frozenBody}</p>
        {frozenAreas.length === 0 ? (
          <p className="mt-3 text-[13px] text-soft">{sm.noneFrozen}</p>
        ) : (
          <ul className="mt-3 space-y-1.5">
            {frozenAreas.map((a) => (
              <li key={a} className="flex items-center justify-between rounded-xl border border-dashed border-frozen-line/60 bg-frozen/40 px-3 py-2">
                <span className="text-sm text-frozen-line">{t.areas[a]}</span>
                <form action={releaseArea.bind(null, a)}>
                  <button className="h-9 rounded-lg px-3 text-[13px] font-bold text-paper hover:bg-ink/40">{sm.release}</button>
                </form>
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

      <section className={card}>
        <h2 className="text-base font-extrabold">{ts.language}</h2>
        <p className="mt-0.5 text-xs text-muted">{ts.languageHelp}</p>
        <div className="mt-3">
          <LanguageSwitch userId={userId} current={saved} labels={{ he: ts.hebrew, en: ts.english, error: ts.error }} />
        </div>
      </section>

      <form action={signOut} className="mx-[18px] mt-6">
        <button className="h-12 w-full rounded-xl border border-line-2 text-sm text-danger hover:border-line-3">{sm.signOut}</button>
      </form>
    </AppShell>
  );
}
