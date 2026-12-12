import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import { requireUserId } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { loadPrefs } from '@/lib/training/prefs';
import { fits, loadContent, loadFitContext } from '@/lib/training/plan';
import { BODY_GOALS, FUTURE_STYLES, INTENSITIES, STYLES } from '@/lib/training/styles';
import { loadWeekPlan } from '@/lib/training/history';
import { SPLITS, resolveSplit } from '@/lib/training/split';
import StyleForm from './StyleForm';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

/** Default workout style and general goal. The app still composes every workout. */
export default async function StylePage() {
  const userId = await requireUserId();
  const { t } = await getI18n();
  const s = t.styles;
  const [prefs, content, fit, week] = await Promise.all([loadPrefs(userId), loadContent(), loadFitContext(userId), loadWeekPlan(userId)]);
  const days = week.days.length || 3;
  const autoPick = resolveSplit('auto', days);
  // Same default as the planner: someone with weights who never chose gets the mixed style.
  const weightsHere = content.v2 && [...content.exById.values()].some((e) => e.loaded && fits(e, fit.ctx));
  const style = prefs.saved ? prefs.style : weightsHere ? 'mixed' : 'calisthenics';
  return (
    <AppShell active="today" nav={t.nav}>
      <header className="flex items-center gap-2 px-[18px] pt-4">
        <Link href="/today" aria-label={s.preview.back} className="flex size-11 items-center justify-center rounded-xl bg-surface hover:bg-raised">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden className="ltr:rotate-180"><path d="m9 6 6 6-6 6" /></svg>
        </Link>
        <h1 className="text-[22px] font-black">{s.page.title}</h1>
      </header>
      <p className="mx-[18px] mt-2 text-sm leading-normal text-soft">{s.page.sub}</p>
      {!prefs.ready && (
        <p className="mx-[18px] mt-3 rounded-xl border border-ember-line bg-ember-bg px-3.5 py-2.5 text-[13px] font-bold text-ember-soft">{s.page.needSql}</p>
      )}
      <StyleForm
        styles={STYLES.map((k) => ({ key: k, name: s.names[k], blurb: s.blurbs[k] }))}
        future={FUTURE_STYLES.map((k) => ({ key: k, name: s.names[k], blurb: s.blurbs[k] }))}
        goals={BODY_GOALS.map((k) => ({ key: k, name: s.goals[k], blurb: s.goalBlurbs[k] }))}
        splits={SPLITS.map((k) => ({ key: k, name: s.split.names[k], blurb: s.split.blurbs[k], tag: k === 'auto' ? s.split.recommended : undefined }))}
        split={prefs.split}
        splitTexts={{ title: s.split.title, sub: s.split.sub, yours: s.split.yours(s.split.names[autoPick]), warn: days < 5 ? s.split.fewDays : null }}
        levels={INTENSITIES.map((k) => ({ key: k, name: s.intensity.names[k], blurb: s.intensity.blurbs[k] }))}
        level={prefs.intensity}
        levelTexts={{ title: s.intensity.title, sub: s.intensity.sub }}
        style={style} goal={prefs.bodyGoal}
        texts={{ styleTitle: s.page.styleTitle, goalTitle: s.page.goalTitle, goalSub: s.page.goalSub, soon: s.page.soon, save: s.page.save, saved: s.page.saved, weightsHint: s.page.weightsHint, failed: s.page.needSql }}
        disabled={!prefs.ready}
      />
    </AppShell>
  );
}
