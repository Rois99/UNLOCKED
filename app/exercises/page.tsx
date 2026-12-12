import Link from 'next/link';
import ExerciseDemo from '@/components/exercise/ExerciseDemo';
import { getI18n } from '@/lib/i18n/server';
import { DEMOS } from '@/lib/exercises/demos';
import { guideFor } from '@/lib/exercises/library';
import { EXERCISE_NAMES } from '@/lib/exercises/names';
import { demoFor } from '@/lib/exercises/demos';
import { localName } from '@/lib/i18n/dictionaries';
import { loadContent } from '@/lib/training/plan';

export const metadata = { title: 'UNLOCKED' };

const FAMILIES = ['pullups', 'dips', 'pushups', 'squats'] as const;

/** Every exercise with its moving demo; tap one for the full guide. */
export default async function ExercisesPage() {
  const { locale, t } = await getI18n();
  const lib = t.flow.library;
  // The calisthenics families come from the built-in names; everything else
  // in the database (weights, conditioning, core) is listed by its category.
  const ids = Object.keys(DEMOS).filter((id) => EXERCISE_NAMES[id]?.goal);
  const dbOnly = [...(await loadContent()).exById.values()].filter((e) => !ids.includes(e.id));
  const extraFamilies = [
    { key: 'weights', title: t.styles.library.weights, list: dbOnly.filter((e) => e.category === 'gym') },
    { key: 'conditioning', title: t.styles.library.conditioning, list: dbOnly.filter((e) => e.category !== 'gym') },
  ].filter((f) => f.list.length > 0);
  return (
    <div className="min-h-dvh bg-ink pb-[calc(96px+env(safe-area-inset-bottom))]">
      <main className="stagger mx-auto max-w-[480px] px-[18px] pt-6">
        <h1 className="text-[34px] font-black leading-none">{lib.title}</h1>
        <p className="mt-2 text-sm text-soft">{lib.sub(ids.length + dbOnly.length)}</p>
        {FAMILIES.map((fam) => (
          <section key={fam} className="mt-7">
            <h2 className="text-lg font-black">{lib.families[fam]}</h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {ids.filter((id) => EXERCISE_NAMES[id]?.goal === fam).map((id) => {
                const g = guideFor(id, locale);
                return (
                  <Link key={id} href={`/exercises/${id}`} className="overflow-hidden rounded-[20px] border border-line bg-surface transition-transform active:scale-[.97]">
                    <div className="relative h-[132px] bg-[#131417]">
                      <ExerciseDemo demo={DEMOS[id]} label={EXERCISE_NAMES[id][locale]} size="sm" className="absolute inset-0" />
                    </div>
                    <div className="p-2.5">
                      <div className="text-sm font-extrabold leading-tight">{EXERCISE_NAMES[id][locale]}</div>
                      <div className="mt-0.5 truncate text-[11px] text-[#FF9A5C]">{g.muscles.filter((m) => m.role === 'primary').map((m) => m.name).join(' · ')}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
        {extraFamilies.map((fam) => (
          <section key={fam.key} className="mt-7">
            <h2 className="text-lg font-black">{fam.title}</h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {fam.list.map((e) => (
                <Link key={e.id} href={`/exercises/${e.id}`} className="overflow-hidden rounded-[20px] border border-line bg-surface transition-transform active:scale-[.97]">
                  <div className="relative h-[132px] bg-[#131417]">
                    <ExerciseDemo demo={demoFor(e.id, { primary: e.primary_muscle, measure: e.measure_type })} label={localName(e, locale)} size="sm" className="absolute inset-0" />
                  </div>
                  <div className="p-2.5">
                    <div className="text-sm font-extrabold leading-tight">{localName(e, locale)}</div>
                    <div className="mt-0.5 truncate text-[11px] text-[#FF9A5C]">{guideFor(e.id, locale, e).muscles.filter((m) => m.role === 'primary').map((m) => m.name).join(' · ')}</div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
