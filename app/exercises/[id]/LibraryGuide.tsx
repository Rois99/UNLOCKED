'use client';

import { useRouter } from 'next/navigation';
import ExerciseGuideView from '@/components/exercise/ExerciseGuideView';
import { DEMOS } from '@/lib/exercises/demos';
import type { ExerciseGuide } from '@/lib/exercises/library';
import { dictionaries, type Locale } from '@/lib/i18n/dictionaries';

export default function LibraryGuide({ id, name, guide, locale }: { id: string; name: string; guide: ExerciseGuide; locale: Locale }) {
  const router = useRouter();
  const d = dictionaries[locale];
  const back = () => (window.history.length > 1 ? router.back() : router.push('/exercises'));
  return <ExerciseGuideView name={name} guide={guide} demo={DEMOS[id]} locale={locale} d={d} onBack={back} backLabel={d.flow.library.back} doneLabel={d.flow.library.back} />;
}
