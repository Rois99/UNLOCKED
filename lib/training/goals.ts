/**
 * The user's active goals with what Today, Progress and the attempt flow need:
 * the measured exercise, its target and the best set so far.
 * Server-only (service role).
 */
import { cache } from 'react';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { localName, type Locale } from '@/lib/i18n/dictionaries';
import { bestSets, loadHistory } from '@/lib/training/history';

type Named = { name: string; name_he: string | null } | null;
type Row = {
  id: string; goal_id: string; priority: number; kind: 'trophy' | 'personal'; current_stage: number;
  skill_id: string | null; exercise_id: string | null; target_value: number | null;
  goals: Named;
  exercises: (Named & { id: string }) | null;
  skills: ({ id: string; name: string; name_he: string | null; exercise_id: string | null; target_value: number | null;
    exercises: Named }) | null;
};

export type GoalView = {
  id:          string;      // user_goals.id
  goalId:      string;      // track, e.g. 'pullups'
  trackName:   string;
  priority:    number;
  kind:        'trophy' | 'personal';
  stage:       number;
  skillId:     string | null;
  skillName:   string | null;
  exerciseId:  string | null;   // what is measured against the target
  exerciseName: string;
  target:      number | null;
  best:        number | null;   // best single set so far, any workout
};

export const loadGoals = cache(async (userId: string, locale: Locale): Promise<GoalView[]> => {
  const [{ data }, history] = await Promise.all([
    supabaseAdmin
      .from('user_goals')
      .select('id, goal_id, priority, kind, current_stage, skill_id, exercise_id, target_value, goals(name, name_he), exercises(id, name, name_he), skills(id, name, name_he, exercise_id, target_value, exercises(name, name_he))')
      .eq('user_id', userId)
      .is('archived_at', null)
      .order('priority'),
    loadHistory(userId),
  ]);
  const best = bestSets(history);

  return ((data ?? []) as unknown as Row[]).map((g) => {
    const exerciseId = g.kind === 'trophy' ? g.skills?.exercise_id ?? null : g.exercise_id;
    const target     = g.kind === 'trophy' ? g.skills?.target_value ?? null : g.target_value;
    const exName     = g.kind === 'trophy' ? localName(g.skills?.exercises, locale) : localName(g.exercises, locale);
    return {
      id: g.id, goalId: g.goal_id, trackName: localName(g.goals, locale), priority: g.priority, kind: g.kind,
      stage: g.current_stage, skillId: g.skill_id, skillName: g.skills ? localName(g.skills, locale) : null,
      exerciseId, exerciseName: exName || localName(g.goals, locale), target,
      best: exerciseId ? best.get(exerciseId) ?? null : null,
    };
  });
});

/** A goal is ready for an attempt once the best set reaches 85% of the target. */
export const READY_SHARE = 0.85;
export function isReady(g: Pick<GoalView, 'best' | 'target'>): boolean {
  return g.target !== null && g.best !== null && g.best >= Math.ceil(g.target * READY_SHARE);
}
