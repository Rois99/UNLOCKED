import Link from 'next/link';
import AppShell, { BackLink } from '@/components/app/AppShell';
import { EmberCoinIcon, ForwardIcon } from '@/components/ui/icons';
import ProofUpload from '@/components/proof/ProofUpload';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { localName } from '@/lib/i18n/dictionaries';
import { buildDepsMap, dbRowToSkill, getSkillState, type DbDependencyRow, type DbSkillRow } from '@/lib/skillUtils';
import { loadCoins } from '@/lib/coins/coins';
import { PRICES } from '@/lib/coins/rules';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

/** Pick a skill whose prerequisites are open, then pay and upload a video to open it. */
export default async function UnlockPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const c = t.coins;

  const [coins, { data: skills }, { data: deps }, { data: owned }] = await Promise.all([
    loadCoins(userId),
    supabaseAdmin.from('skills').select('*').order('xp'),
    supabaseAdmin.from('skill_dependencies').select('skill_id, prerequisite_id'),
    supabaseAdmin.from('user_unlocked_skills').select('skill_id').eq('user_id', userId),
  ]);
  const ownedIds = (owned ?? []).map((r) => r.skill_id as string);
  const depsMap = buildDepsMap((deps ?? []) as DbDependencyRow[]);
  const open = ((skills ?? []) as (DbSkillRow & { name_he: string | null })[])
    .filter((row) => getSkillState(dbRowToSkill(row, depsMap), ownedIds) === 'available');
  const picked = s ? open.find((x) => x.id === s) ?? null : null;
  const afford = coins.enabled && coins.balance >= PRICES.unlock;

  return (
    <AppShell active="profile" nav={t.nav}>
      <header className="px-[18px] pt-2.5">
        <BackLink href={picked ? '/coins/unlock' : '/coins'}>{c.back}</BackLink>
        <h1 className="mt-1 text-[32px] font-black leading-none">{c.unlockTitle}</h1>
        <p className="mt-2 text-[13px] leading-normal text-soft">{c.unlockBody(PRICES.unlock)}</p>
        <p className="mt-2 flex items-center gap-1.5 text-xs font-bold text-gold"><EmberCoinIcon size={14} />{c.unlockCost(PRICES.unlock, coins.balance)}</p>
      </header>

      {!coins.enabled ? (
        <p className="mx-[18px] mt-4 text-[13px] text-soft">{c.off}</p>
      ) : picked ? (
        <section className="mx-[18px] mt-4 rounded-[20px] border border-gold-line bg-gold-bg p-4">
          <h2 className="text-xl font-black">{localName(picked, locale)}</h2>
          {locale === 'en' && <p className="mt-1 text-xs leading-normal text-gold-soft">{picked.description}</p>}
          <div className="mt-3">
            {afford ? (
              <ProofUpload skillId={picked.id} unlock doneHref={`/trophy/${picked.id}?new=1`}
                labels={{ ...t.proof.upload, pick: c.unlockPick(PRICES.unlock), errors: { ...t.proof.upload.errors, poor: c.unlockPoor } }} />
            ) : (
              <p className="text-[13px] font-bold text-soft">{c.unlockPoor}</p>
            )}
          </div>
        </section>
      ) : open.length === 0 ? (
        <p className="mx-[18px] mt-4 text-[13px] text-soft">{c.unlockNone}</p>
      ) : (
        <ul className="mx-[18px] mt-4 grid gap-2">
          {open.map((row) => (
            <li key={row.id}>
              <Link href={`/coins/unlock?s=${row.id}`} className="press flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 hover:border-line-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-extrabold">{localName(row, locale)}</span>
                  {locale === 'en' && <span className="block truncate text-xs text-muted">{row.description}</span>}
                </span>
                <span className="num text-xs text-muted">{row.xp} XP</span>
                <ForwardIcon className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
}
