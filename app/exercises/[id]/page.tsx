import { notFound } from 'next/navigation';
import { getI18n } from '@/lib/i18n/server';
import { DEMOS } from '@/lib/exercises/demos';
import { guideFor } from '@/lib/exercises/library';
import { EXERCISE_NAMES } from '@/lib/exercises/names';
import { localName } from '@/lib/i18n/dictionaries';
import { loadContent } from '@/lib/training/plan';
import LibraryGuide from './LibraryGuide';

export const metadata = { title: 'UNLOCKED' };

export default async function ExercisePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { locale } = await getI18n();
  // Exercises with a full guide in code, else any exercise in the database (weights, Tabata, core).
  const known = DEMOS[id] && EXERCISE_NAMES[id];
  const row = known ? undefined : (await loadContent()).exById.get(id);
  if (!known && !row) notFound();
  const name = known ? EXERCISE_NAMES[id][locale] : localName(row!, locale);
  const fallback = row ? { primary: row.primary_muscle, measure: row.measure_type } : undefined;
  return (
    <div className="min-h-dvh bg-ink pb-[calc(80px+env(safe-area-inset-bottom))]">
      <main className="mx-auto max-w-[480px]">
        <LibraryGuide id={id} name={name} guide={guideFor(id, locale, row)} locale={locale} fallback={fallback} />
      </main>
    </div>
  );
}
