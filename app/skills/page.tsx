import AppShell from '@/components/app/AppShell';
import SkillsClient from '@/components/skills/SkillsClient';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import type { DbSkillRow, DbDependencyRow } from '@/lib/skillUtils';
import { calcLevel } from '@/lib/skillUtils';
import { getI18n } from '@/lib/i18n/server';
import { localName } from '@/lib/i18n/dictionaries';
import { loadGoals } from '@/lib/training/goals';
import { loadContent } from '@/lib/training/plan';
import type { SkillInfo } from '@/components/skills/UploadProofModal';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

export default async function SkillsPage() {
  // ── Resolve authenticated user ───────────────────────────────────────────
  const user = { id: await requireUserId() };

  const { locale, t } = await getI18n();
  const ts = t.skillsPage;

  // ── Fetch all skills, dependency edges, and current user's progress ─────
  // All three in one round trip.
  const [
    { data: skills = [] },
    { data: deps   = [] },
    { data: unlockedRows = [] },
    goals,
    { exById },
  ] = await Promise.all([
    supabaseAdmin.from('skills').select('*').order('xp'),
    supabaseAdmin.from('skill_dependencies').select('skill_id, prerequisite_id'),
    supabaseAdmin.from('user_unlocked_skills').select('skill_id').eq('user_id', user.id),
    loadGoals(user.id, locale),
    loadContent(),
  ]);
  const unlockedSkillIds = (unlockedRows ?? []).map((r: { skill_id: string }) => r.skill_id);

  // What each skill's sheet offers: its target and standard, and one next step.
  const sk = t.skillSheet;
  const info: Record<string, SkillInfo> = {};
  for (const s of (skills ?? []) as (DbSkillRow & { exercise_id?: string | null; target_value?: number | null })[]) {
    const ex = s.exercise_id ? exById.get(s.exercise_id) : undefined;
    const goal = goals.find((g) => g.skillId === s.id);
    const link = unlockedSkillIds.includes(s.id) ? { href: `/trophy/${s.id}`, label: sk.openTrophy }
      : goal ? { href: `/attempt/${goal.id}`, label: sk.planAttempt }
      : ex && goals.length < 4 ? { href: '/goals', label: sk.setGoal }
      : null;
    info[s.id] = {
      target: s.target_value && ex ? sk.target(s.target_value, localName(ex, locale)) : null,
      standard: ex ? ((locale === 'he' && ex.standard_he) || ex.standard || null) : null,
      link,
    };
  }

  // ── XP header stats ──────────────────────────────────────────────────────
  const totalXP    = (skills as DbSkillRow[])
    .filter((s) => unlockedSkillIds.includes(s.id))
    .reduce((sum, s) => sum + s.xp, 0);
  const level       = calcLevel(totalXP);
  const xpIntoLevel = totalXP % 1000;
  const progressPct = (xpIntoLevel / 1000) * 100;

  return (
    <AppShell active="path" nav={t.nav} wide>
      <header className="px-[18px] pt-[22px]">
        <div className="flex items-end justify-between gap-3">
          <h1 className="text-4xl font-black leading-none">{ts.title}</h1>
          <span className="num rounded-lg border border-gold-line bg-gold-bg px-2.5 py-1.5 text-xs text-gold" dir="ltr">{totalXP.toLocaleString()} XP</span>
        </div>
        <p className="mt-2 text-[13px] text-muted">
          {ts.hintStart}<span className="font-bold text-ember-2">{ts.hintNode}</span>{ts.hintEnd}
        </p>
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-xs">
            <span className="font-bold text-soft">{ts.level(level)}</span>
            <span className="num text-muted" dir="ltr">{xpIntoLevel} / 1000</span>
          </div>
          <div className="h-[5px] w-full rounded-[5px] bg-line-2">
            <div className="h-full rounded-[5px] bg-paper" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </header>

      {/* ── Skill tree client island ───────────────────────────────── */}
      <div className="mt-4 px-2">
        <SkillsClient
          allSkills={(skills as (DbSkillRow & { name_he?: string | null })[]).map((s) => ({ ...s, name: localName(s, locale) }))}
          allDeps={deps            as DbDependencyRow[]}
          unlockedSkillIds={unlockedSkillIds}
          labels={{ dragHint: ts.dragHint, or: ts.or }}
          info={info}
          sheetLabels={{ close: sk.close, noGoal: sk.noGoal }}
        />
      </div>
    </AppShell>
  );
}
