import { notFound } from 'next/navigation';
import Link from 'next/link';
import { BackLink } from '@/components/app/AppShell';
import { ShareIcon } from '@/components/ui/icons';
import ProofUpload from '@/components/proof/ProofUpload';
import Celebrate from '@/components/fx/Celebrate';
import { latestProof } from '@/lib/proofs';
import { deleteProof } from '../actions';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { localName } from '@/lib/i18n/dictionaries';
import { nowMs } from '@/lib/time';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

/** A trophy keeps its glow for this long after it was last shown. */
const ACTIVE_DAYS = 90;

export default async function TrophyPage({ params, searchParams }: {
  params: Promise<{ skillId: string }>; searchParams: Promise<{ new?: string }>;
}) {
  const [{ skillId }, { new: isNew }] = await Promise.all([params, searchParams]);
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const tr = t.trophy;

  const [{ data: owned }, { data: skill }, { data: children }, proof] = await Promise.all([
    supabaseAdmin.from('user_unlocked_skills').select('unlocked_at, verified_at').eq('user_id', userId).eq('skill_id', skillId).maybeSingle(),
    supabaseAdmin.from('skills').select('id, name, name_he, target_value, exercises(name, name_he)').eq('id', skillId).maybeSingle(),
    supabaseAdmin.from('skill_dependencies').select('skills!skill_dependencies_skill_id_fkey(id, name, name_he)').eq('prerequisite_id', skillId),
    latestProof(userId, skillId),
  ]);
  const pf = t.proof;
  if (!owned || !skill) notFound();

  const name = localName(skill, locale);
  const exName = localName(skill.exercises as unknown as { name: string; name_he: string | null } | null, locale);
  const target = skill.target_value as number | null;
  const since = Math.floor((nowMs() - Date.parse(owned.verified_at)) / 86_400_000);
  const left = ACTIVE_DAYS - since;
  const until = new Date(Date.parse(owned.verified_at) + ACTIVE_DAYS * 86_400_000)
    .toLocaleDateString(locale === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'long' });
  const opened = ((children ?? []) as unknown as { skills: { id: string; name: string; name_he: string | null } | null }[])
    .flatMap((c) => (c.skills ? [c.skills] : []));
  const share = `https://wa.me/?text=${encodeURIComponent(tr.shareText(name))}`;

  return (
    <div className="min-h-dvh bg-ink">
      <main className="stagger mx-auto max-w-[480px] pb-[calc(150px+env(safe-area-inset-bottom))]">
        {!isNew && <header className="px-[18px] pt-2.5"><BackLink href="/profile">{t.nav.profile}</BackLink></header>}

        <section className={`relative px-[18px] text-center ${isNew ? 'pt-9' : 'pt-3'}`}>
          {isNew && <Celebrate sound="trophy" count={50} seed={11} />}
          <svg className={`mx-auto block ${isNew ? 'pop' : ''}`} width="170" height="170" viewBox="0 0 170 170" role="img" aria-label={name}>
            <circle className="shine" cx="85" cy="85" r="82" fill="none" stroke="#E2B55A" strokeWidth="1" />
            <circle cx="85" cy="85" r="72" fill="none" stroke="#3A3020" strokeWidth="6" />
            <circle cx="85" cy="85" r="72" fill="none" stroke="#E2B55A" strokeWidth="6" strokeLinecap="round"
              strokeDasharray={`${(2 * Math.PI * 72 * Math.max(0, Math.min(1, left / ACTIVE_DAYS))).toFixed(1)} 999`} transform="rotate(-90 85 85)" />
            <path d="M85 26 133 46v38c0 28-20 46-48 58-28-12-48-30-48-58V46z" fill="#2A2315" stroke="#E2B55A" strokeWidth="2.5" />
            <path d="M85 38 122 54v30c0 21-15 35-37 45-22-10-37-24-37-45V54z" fill="none" stroke="#E2B55A" strokeWidth="1" opacity=".5" />
            <text x="85" y="98" textAnchor="middle" fontFamily="var(--font-plex-mono)" fontWeight="600" fontSize="40" fill="#F0D08F">{target ?? '★'}</text>
          </svg>
          <div className="mt-3.5 text-[13px] font-extrabold tracking-[.1em] text-gold">{isNew ? tr.unlocked : tr.earned}</div>
          <h1 className="mt-1 text-4xl font-black leading-[1.05]">{name}</h1>
          {target && exName && <div className="mt-1 text-sm text-muted">{tr.proofLine(target, exName)}</div>}
        </section>

        <section className="mx-[18px] mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-[14px] border border-line bg-surface p-3">
            <div className="text-[13px] font-extrabold">{tr.forever}</div>
            <div className="mt-0.5 text-xs leading-snug text-muted">{tr.foreverBody}</div>
          </div>
          {left > 0 ? (
            <div className="rounded-[14px] border border-gold-line bg-gold-bg p-3">
              <div className="text-[13px] font-extrabold text-gold">{tr.active(left)}</div>
              <div className="mt-0.5 text-xs leading-snug text-gold-soft">{tr.activeBody(target ?? 0, until)}</div>
            </div>
          ) : (
            <div className="rounded-[14px] border border-line bg-surface p-3">
              <div className="text-[13px] font-extrabold text-muted">{tr.faded}</div>
              <div className="mt-0.5 text-xs leading-snug text-muted">{tr.fadedBody(target ?? 0)}</div>
            </div>
          )}
        </section>

        <section className="mx-[18px] mt-3 rounded-[14px] border border-line bg-surface p-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[13px] font-extrabold">{tr.proofVideo}</h2>
            {proof && <span className="text-[11px] text-muted">{pf.onlyYou}</span>}
          </div>
          {proof?.url ? (
            <>
              <video src={proof.url} controls playsInline preload="metadata" className="mt-2 aspect-video w-full rounded-lg bg-ink" />
              <form action={deleteProof.bind(null, proof.id)} className="mt-1.5 text-end">
                <button className="h-9 rounded-lg px-2 text-xs text-muted hover:text-danger">{pf.remove}</button>
              </form>
            </>
          ) : (
            <div className="mt-2">
              <p className="mb-2 text-xs leading-normal text-muted">{pf.why}</p>
              <ProofUpload skillId={skillId} labels={pf.upload} />
            </div>
          )}
        </section>

        <section className="mx-[18px] mt-4">
          <h2 className="text-sm font-extrabold">{tr.opened}</h2>
          {opened.length === 0 ? (
            <p className="mt-2 text-[13px] text-muted">{tr.openedNone}</p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {opened.map((s) => <span key={s.id} className="rounded-[10px] border border-line-2 px-3 py-2 text-[13px]">{localName(s, locale)}</span>)}
            </div>
          )}
        </section>

        <div className="fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-ink via-ink to-transparent pt-6" style={{ paddingBottom: 'calc(22px + env(safe-area-inset-bottom, 0px))' }}>
          <div className="mx-auto flex max-w-[480px] flex-col gap-2 px-[18px]">
            <a href={share} target="_blank" rel="noopener noreferrer"
              className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-gold text-base font-black text-gold-ink">
              <ShareIcon />{tr.share}
            </a>
            <Link href="/skills" className="flex h-12 items-center justify-center rounded-[14px] text-[15px] font-bold text-gold hover:text-gold-2">{tr.toTree}</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
