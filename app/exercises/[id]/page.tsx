import { notFound } from 'next/navigation';
import { getI18n } from '@/lib/i18n/server';
import { DEMOS } from '@/lib/exercises/demos';
import { guideFor } from '@/lib/exercises/library';
import { EXERCISE_NAMES } from '@/lib/exercises/names';
import LibraryGuide from './LibraryGuide';

export const metadata = { title: 'UNLOCKED' };

export default async function ExercisePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!DEMOS[id] || !EXERCISE_NAMES[id]) notFound();
  const { locale } = await getI18n();
  return (
    <div className="min-h-dvh bg-ink pb-[calc(80px+env(safe-area-inset-bottom))]">
      <main className="mx-auto max-w-[480px]">
        <LibraryGuide id={id} name={EXERCISE_NAMES[id][locale]} guide={guideFor(id, locale)} locale={locale} />
      </main>
    </div>
  );
}
