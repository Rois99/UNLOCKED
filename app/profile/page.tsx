import Link from 'next/link';
import AppShell from '@/components/app/AppShell';
import Avatar from '@/components/avatar/Avatar';
import { CupIcon, EmberCoinIcon, FlameIcon, ForwardIcon, GearIcon, MedalIcon, PencilIcon } from '@/components/ui/icons';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { calcAge, calcLevel } from '@/lib/skillUtils';
import { getI18n } from '@/lib/i18n/server';
import { localName } from '@/lib/i18n/dictionaries';
import { parseLook } from '@/lib/avatar';
import { loadHistory, loadPlannedWeeks, toFinished } from '@/lib/training/history';
import { loadPeriod } from '@/lib/training/period';
import { buildSeries, weeklySummary } from '@/lib/progress';
import { loadPartnership } from '@/lib/social/partner';
import { nowMs } from '@/lib/time';
import { loadCoins } from '@/lib/coins/coins';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

type ProfileRow = {
  id: string; username: string; height_m: number | null; weight_kg: number | null; dob: string | null; bio: string | null;
  location: string | null; is_coach: boolean; joined_at: string; instagram_handle: string | null; motivation_quote: string | null;
  avatar: unknown;
  user_unlocked_skills: { skill_id: string; unlocked_at: string; verified_at: string;
    skills: { name: string; name_he: string | null; xp: number; category: string; target_value: number | null } | null }[];
};

const ACTIVE_DAYS = 90;

export default async function ProfilePage() {
  const userId = await requireUserId();
  const { locale, t } = await getI18n();
  const tp = t.profilePage;

  const [{ data }, history, plannedWeeks, partner, period] = await Promise.all([
    supabaseAdmin
      .from('profiles')
      .select(`id, username, height_m, weight_kg, dob, bio, location, is_coach, joined_at, instagram_handle, motivation_quote, avatar,
        user_unlocked_skills ( skill_id, unlocked_at, verified_at, skills ( name, name_he, xp, category, target_value ) )`)
      .eq('id', userId)
      .single(),
    loadHistory(userId),
    loadPlannedWeeks(userId),
    loadPartnership(userId),
    loadPeriod(userId),
  ]);
  const profile = data as unknown as ProfileRow | null;

  if (!profile) {
    return <AppShell active="profile" nav={t.nav}><p className="px-[18px] pt-20 text-center text-muted">{tp.notFound}</p></AppShell>;
  }

  const trophies = [...(profile.user_unlocked_skills ?? [])].sort((a, b) => Date.parse(b.unlocked_at) - Date.parse(a.unlocked_at));
  const totalXP  = trophies.reduce((sum, r) => sum + (r.skills?.xp ?? 0), 0);
  const level    = calcLevel(totalXP);
  const xpInto   = totalXP % 1000;
  const age      = profile.dob ? calcAge(profile.dob) : null;
  const finished = toFinished(history);
  const streak   = weeklySummary(finished, buildSeries(finished), plannedWeeks, new Date(), period.frozen).streak;
  const dateLocale = locale === 'he' ? 'he-IL' : 'en-GB';
  const look = parseLook(profile.avatar);
  const coins = await loadCoins(userId);

  return (
    <AppShell active="profile" nav={t.nav}>
      <header className="flex items-center justify-between px-[18px] pt-[18px]">
        <h1 className="text-4xl font-black leading-none">{t.nav.profile}</h1>
        <Link href="/settings" aria-label={tp.settings} className="flex size-11 items-center justify-center rounded-xl border border-line bg-surface text-soft hover:text-paper">
          <GearIcon />
        </Link>
      </header>

      {/* ── Who ───────────────────────────────────────────────────── */}
      <section className="mx-[18px] mt-[18px] flex items-center gap-4 rounded-[20px] border border-line bg-surface p-4">
        <Link href="/profile/avatar" className={`w-[64px] flex-none ${coins.owned.has('aura') ? 'aura' : ''}`} aria-label={t.progressScreen.editAvatar}>
          <Avatar view="front" look={look} label={profile.username} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-2xl font-black">{profile.username}</h2>
            {profile.is_coach && <span className="rounded-md bg-duo px-1.5 py-0.5 text-[10px] font-bold">{tp.coach}</span>}
          </div>
          <div className="text-xs text-muted">
            {tp.memberSince(new Date(profile.joined_at).toLocaleDateString(dateLocale, { month: 'long', year: 'numeric' }))}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-xs">
            <span className="font-bold text-soft">{tp.level(level)}</span>
            <span className="num text-muted" dir="ltr">{xpInto} / 1000 XP</span>
          </div>
          <div className="mt-1 h-[5px] rounded-[5px] bg-line-2"><div className="h-full rounded-[5px] bg-paper" style={{ width: `${xpInto / 10}%` }} /></div>
        </div>
      </section>

      {(profile.bio || profile.motivation_quote) && (
        <section className="mx-[18px] mt-2.5 space-y-1.5 px-1 text-[13px] leading-normal text-soft">
          {profile.bio && <p>{profile.bio}</p>}
          {profile.motivation_quote && <p className="text-muted">“{profile.motivation_quote}”</p>}
        </section>
      )}

      <section className="mx-[18px] mt-3 grid grid-cols-3 gap-2 text-center">
        <Tile value={<span className="inline-flex items-center gap-1"><FlameIcon className="text-ember" />{streak}</span>} label={t.progressScreen.streak(streak).replace(/^\d+\s*/, '')} />
        <Tile value={history.length} label={t.progressScreen.workouts} />
        <Tile value={trophies.length} label={tp.arsenal} />
      </section>

      {coins.enabled && (
        <Link href="/coins" className="press mx-[18px] mt-2 flex items-center gap-3 rounded-[14px] border border-gold-line bg-gold-bg px-3.5 py-3 hover:border-gold">
          <EmberCoinIcon size={26} className="float flex-none" />
          <span className="flex-1 text-sm font-extrabold">{t.coins.balance}</span>
          <span className="num text-xl text-gold">{coins.balance}</span>
          <ForwardIcon className="text-gold" />
        </Link>
      )}

      {/* ── Trophies ──────────────────────────────────────────────── */}
      <section className="mx-[18px] mt-3 rounded-[20px] border border-line bg-surface p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-extrabold">{tp.arsenal}</h2>
          <span className="text-xs text-muted">{tp.skillsVerified(trophies.length)}</span>
        </div>
        {trophies.length === 0 ? (
          <p className="mt-3 text-[13px] text-muted">{tp.noSkills}</p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {trophies.map((r) => {
              const active = nowMs() - Date.parse(r.verified_at) < ACTIVE_DAYS * 86_400_000;
              return (
                <Link key={r.skill_id} href={`/trophy/${r.skill_id}`}
                  className={`flex items-center gap-2.5 rounded-[14px] border p-3 ${active ? 'border-gold-line bg-gold-bg' : 'border-line bg-ink'}`}>
                  <CupIcon size={24} className={`flex-none ${active ? 'text-gold' : 'text-muted'}`} />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-extrabold">{localName(r.skills, locale)}</div>
                    <div className="text-[11px] text-muted">{t.categories[r.skills?.category ?? ''] ?? ''} · {r.skills?.xp ?? 0} XP</div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* ── Process achievements (completed periods) ──────────────── */}
      {period.closed.length > 0 && (
        <section className="mx-[18px] mt-3 rounded-[20px] border border-line bg-surface p-4">
          <h2 className="text-base font-extrabold">{t.period.history}</h2>
          <ul className="mt-3 space-y-2">
            {period.closed.map((c) => (
              <li key={c.id} className="flex items-center gap-2.5 rounded-[14px] border border-gold-line bg-gold-bg p-3">
                <MedalIcon className="flex-none text-gold" />
                <div className="min-w-0">
                  <div className="text-[13px] font-extrabold">{t.period.achievement(c.weeks)}</div>
                  <div className="text-[11px] text-gold-soft">{t.period.achievementLine(c.savedWeeks, c.weeks, c.pauseDays)}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── Body ──────────────────────────────────────────────────── */}
      <section className="mx-[18px] mt-3 rounded-[20px] border border-line bg-surface p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold">{tp.athleteStats}</h2>
          <Link href="/profile/edit" className="flex h-8 items-center gap-[5px] rounded-[9px] border border-line-2 px-2.5 text-xs font-bold hover:border-line-3">
            <PencilIcon />{tp.editProfile}
          </Link>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <Tile small value={profile.height_m ? `${profile.height_m}${tp.meters}` : '–'} label={tp.height} />
          <Tile small value={profile.weight_kg ? `${profile.weight_kg}${tp.kg}` : '–'} label={tp.weight} />
          <Tile small value={age ?? '–'} label={tp.age} />
        </div>
      </section>

      <nav className="mx-[18px] mt-3 divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface">
        <Row href="/goals" label={t.goalsPage.title} />
        <Row href="/period" label={period.active ? t.period.chip(period.active.state.week, period.active.weeks) : t.period.title} />
        <Row href="/partner" label={partner ? `${t.settingsMore.partner} · ${partner.other.username}` : t.home.partnerInvite} />
        <Row href="/profile/avatar" label={t.settingsMore.avatar} />
        <Row href="/settings" label={tp.settings} />
      </nav>
    </AppShell>
  );
}

function Tile({ value, label, small = false }: { value: React.ReactNode; label: string; small?: boolean }) {
  return (
    <div className={`rounded-[14px] ${small ? 'bg-ink' : 'border border-line bg-surface'} p-3`}>
      <div className={`num ${small ? 'text-lg' : 'text-[22px]'}`}>{value}</div>
      <div className="text-[11px] text-muted">{label}</div>
    </div>
  );
}

function Row({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="flex min-h-[52px] items-center justify-between px-4 text-sm hover:bg-raised">
      {label}<ForwardIcon className="text-muted" />
    </Link>
  );
}
