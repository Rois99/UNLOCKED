import { BackLink } from '@/components/app/AppShell';
import { FlameTallIcon, MedalIcon } from '@/components/ui/icons';
import { requireUserId } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getI18n } from '@/lib/i18n/server';
import { duoWeek, loadPartnership } from '@/lib/social/partner';
import { nowMs } from '@/lib/time';
import { cookies } from 'next/headers';
import CopyButton from '@/components/ui/CopyButton';
import { INVITE_COOKIE, existingInvite, readInvite, siteOrigin } from '@/lib/social/invites';
import { loadPeriod } from '@/lib/training/period';
import { acceptInvite, acceptPartner, createInvite, dismissInvite, endPartner, nudgePartner } from './actions';

export const dynamic  = 'force-dynamic';
export const metadata = { title: 'UNLOCKED' };

const ERRORS = ['notFound', 'busy', 'self', 'invite', 'private'] as const;

export default async function PartnerPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  const userId = await requireUserId();
  const { t } = await getI18n();
  const pt = t.partner;

  const jar = await cookies();
  const [partner, { data: me }, incoming, link, origin] = await Promise.all([
    loadPartnership(userId),
    supabaseAdmin.from('profiles').select('username').eq('id', userId).maybeSingle(),
    readInvite(jar.get(INVITE_COOKIE)?.value),
    existingInvite(userId),
    siteOrigin(),
  ]);
  const err = ERRORS.find((x) => x === e);
  const p2 = t.partner2;
  const errorText = err === 'invite' || err === 'private' ? p2[err] : err ? pt[err] : null;
  const url = link ? `${origin}/join/${link}` : null;

  return (
    <div className="min-h-dvh bg-ink">
      <main className="mx-auto max-w-[480px] pb-16">
        <header className="px-[18px] pt-2.5"><BackLink href="/today">{pt.back}</BackLink></header>
        {!partner && incoming && incoming.inviterId !== userId && (
          <section className="mx-[18px] mt-6 rounded-[20px] border border-ember-line bg-ember-bg p-5 text-center">
            <Initial name={incoming.inviterName} duo />
            <p className="mt-3 text-lg font-extrabold">{p2.incoming(incoming.inviterName)}</p>
            <p className="mt-1 text-xs leading-normal text-ember-soft">{p2.incomingBody} {pt.privacy}</p>
            <div className="mt-4 flex gap-2">
              <form action={acceptInvite} className="flex-1">
                <button data-sound="go" className="h-12 w-full rounded-xl bg-ember font-black text-ink">{p2.accept}</button>
              </form>
              <form action={dismissInvite}>
                <button className="h-12 rounded-xl border border-line-2 px-4 text-sm text-soft">{p2.notNow}</button>
              </form>
            </div>
          </section>
        )}
        {!partner && (!incoming || incoming.inviterId === userId) && (
          <Invite error={errorText} pt={pt} p2={p2} url={url} myName={me?.username ?? ''} />
        )}
        {partner && errorText && <p role="alert" className="mx-[18px] mt-3 text-xs text-danger">{errorText}</p>}
        {partner?.status === 'pending' && (
          <section className="mx-[18px] mt-6 rounded-[20px] border border-line bg-surface p-5 text-center">
            <Initial name={partner.other.username} duo />
            <p className="mt-3 text-lg font-extrabold">
              {partner.iInvited ? pt.pendingOut(partner.other.username) : pt.pendingIn(partner.other.username)}
            </p>
            <p className="mt-2 text-xs leading-normal text-muted">{pt.privacy}</p>
            <div className="mt-4 flex gap-2">
              {!partner.iInvited && (
                <form action={acceptPartner} className="flex-1">
                  <button data-sound="go" className="h-12 w-full rounded-xl bg-ember font-black text-ink">{pt.accept}</button>
                </form>
              )}
              <form action={endPartner} className="flex-1">
                <button className="h-12 w-full rounded-xl border border-line-2 text-sm text-soft">{partner.iInvited ? pt.cancelInvite : pt.decline}</button>
              </form>
            </div>
          </section>
        )}
        {partner?.status === 'active' && <Active userId={userId} myName={me?.username ?? ''} partner={partner} pt={pt} p2={p2} />}
      </main>
    </div>
  );
}

type PT = Awaited<ReturnType<typeof getI18n>>['t']['partner'];
type P2 = Awaited<ReturnType<typeof getI18n>>['t']['partner2'];

async function Active({ userId, myName, partner, pt, p2 }: {
  userId: string; myName: string; partner: NonNullable<Awaited<ReturnType<typeof loadPartnership>>>; pt: PT; p2: P2;
}) {
  const [duo, period] = await Promise.all([duoWeek(userId, partner.other.id), loadPeriod(userId)]);
  const them = partner.other.username;
  const daysLeft = 6 - new Date().getDay();
  const theyLeft = Math.max(0, duo.them.planned - duo.them.done);
  const iLeft = Math.max(0, duo.me.planned - duo.me.done);
  const next = pt.milestones.find(([w]) => w > duo.streak);

  const since = new Date(nowMs() - 12 * 3_600_000).toISOString();
  const { data: sent } = await supabaseAdmin.from('partner_nudges').select('id').eq('from_id', userId).gte('created_at', since).limit(1).maybeSingle();
  // Opening this screen counts as seeing the partner's push.
  await supabaseAdmin.from('partner_nudges').update({ seen_at: new Date().toISOString() }).eq('to_id', userId).is('seen_at', null);

  return (
    <>
      <section className="px-[18px] pt-[22px] text-center">
        <div className="flex items-center justify-center gap-3">
          <Initial name={myName} />
          <FlameTallIcon width={44} height={52} className="text-ember" />
          <Initial name={them} duo />
        </div>
        <h1 className="mt-3.5 text-[44px] font-black leading-none">{pt.together(duo.streak)}</h1>
        <div className="mt-1.5 text-sm text-muted">{pt.sub}</div>
      </section>

      <section className="mx-[18px] mt-[22px] rounded-2xl border border-line bg-surface p-3.5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-extrabold">{pt.thisWeek}</h2>
          <span className="text-xs text-muted">{pt.closesIn(daysLeft)}</span>
        </div>
        <Row name={myName} done={duo.me.done} planned={duo.me.planned} />
        <Row name={them} done={duo.them.done} planned={duo.them.planned} />
      </section>

      {(duo.them.live || duo.them.paused || duo.me.paused || period.active) && (
        <ul className="mx-[18px] mt-2 space-y-1 text-xs text-muted">
          {duo.them.live && <li className="font-bold text-ember-2">● {p2.live(them)}</li>}
          {duo.them.paused && <li>{p2.theyPaused(them)}</li>}
          {duo.me.paused && <li>{p2.youPaused}</li>}
          {period.active && <li>{p2.pauseLeft(period.active.state.pauseDaysLeft)}</li>}
        </ul>
      )}

      <section className="mx-[18px] mt-2.5 rounded-2xl border border-ember-line bg-ember-bg p-3.5">
        <div className="text-sm font-extrabold">
          {theyLeft > 0 ? pt.missing(them, theyLeft) : iLeft > 0 ? pt.youMissing(iLeft) : pt.bothDone}
        </div>
        <div className="mt-0.5 text-xs text-ember-soft">
          {theyLeft > 0 ? pt.missingBody : iLeft > 0 ? pt.youMissingBody : pt.bothDoneBody}
        </div>
        {theyLeft > 0 && (
          <form action={nudgePartner}>
            <button data-sound="sent" disabled={!!sent} className="mt-2.5 flex h-[46px] w-full items-center justify-center rounded-xl bg-ember text-[15px] font-black text-ink disabled:opacity-60">
              {sent ? pt.nudged : pt.nudge(them)}
            </button>
          </form>
        )}
      </section>

      {next && (
        <section className="mx-[18px] mt-2.5 flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5">
          <MedalIcon className="flex-none text-gold" />
          <div className="flex-1">
            <div className="text-[13px] font-extrabold">{pt.milestone(next[0] - duo.streak, next[1])}</div>
            <div className="mt-1.5 h-[5px] rounded-[5px] bg-line-2">
              <div className="h-full rounded-[5px] bg-gold" style={{ width: `${Math.round((duo.streak / next[0]) * 100)}%` }} />
            </div>
            <div className="mt-1 text-xs text-muted">{pt.milestoneBody}</div>
          </div>
        </section>
      )}

      <p className="mx-[18px] mt-3.5 text-xs leading-[1.55] text-muted">{pt.rules} {pt.privacy}</p>

      <details className="mx-[18px] mt-6 text-center">
        <summary className="cursor-pointer text-[13px] text-muted">{pt.manage}</summary>
        <form action={endPartner} className="mt-3">
          <p className="text-xs text-muted">{pt.endConfirm}</p>
          <button className="mt-2 h-11 rounded-xl border border-line-2 px-4 text-sm text-danger">{pt.end}</button>
        </form>
      </details>
    </>
  );
}

function Row({ name, done, planned }: { name: string; done: number; planned: number }) {
  const cells = Math.max(1, planned);
  return (
    <div className="mt-3 flex items-center gap-2.5">
      <span className="w-16 truncate text-[13px] font-bold">{name}</span>
      <div className="grid flex-1 gap-[5px]" style={{ gridTemplateColumns: `repeat(${cells}, minmax(0, 1fr))` }}>
        {Array.from({ length: cells }, (_, i) => <i key={i} className={`h-2.5 rounded-[5px] ${i < done ? 'bg-ember' : 'bg-line-2'}`} />)}
      </div>
      <span className="num w-9 text-end text-[13px]" dir="ltr">{done}/{planned}</span>
    </div>
  );
}

function Initial({ name, duo = false }: { name: string; duo?: boolean }) {
  return (
    <span className={`flex size-[60px] items-center justify-center rounded-[18px] text-[22px] font-black ${duo ? 'bg-duo' : 'border border-line-2 bg-raised'}`}>
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

function Invite({ error, pt, p2, url, myName }: { error: string | null; pt: PT; p2: P2; url: string | null; myName: string }) {
  const wa = url ? `https://wa.me/?text=${encodeURIComponent(p2.shareText(myName, url))}` : null;
  return (
    <section className="px-[18px] pt-6">
      <div className="flex items-center gap-3">
        <span className="flex size-[60px] items-center justify-center rounded-[18px] border border-dashed border-line-3 text-2xl text-muted">+</span>
        <FlameTallIcon width={34} height={40} className="text-ember/50" />
        <span className="flex size-[60px] items-center justify-center rounded-[18px] border border-dashed border-line-3 text-2xl text-muted">+</span>
      </div>
      <h1 className="mt-5 text-[32px] font-black leading-tight">{pt.inviteTitle}</h1>
      <p className="mt-2 text-sm leading-normal text-soft">{pt.inviteBody}</p>
      <p className="mt-2 text-xs leading-normal text-muted">{p2.linkBody}</p>
      {url && wa ? (
        <div className="mt-5 space-y-2">
          <div className="truncate rounded-xl border border-line-2 bg-surface px-3 py-3 font-mono text-xs text-soft" dir="ltr">{url}</div>
          <a href={wa} target="_blank" rel="noopener noreferrer"
            className="flex h-12 items-center justify-center rounded-xl bg-ember font-black text-ink">{p2.whatsapp}</a>
          <CopyButton text={url} label={p2.copy} done={p2.copied} className="h-11 w-full rounded-xl border border-line-2 text-sm font-bold text-soft" />
        </div>
      ) : (
        <form action={createInvite} className="mt-5">
          <button className="h-12 w-full rounded-xl bg-ember font-black text-ink">{p2.makeLink}</button>
        </form>
      )}
      {error && <p role="alert" className="mt-2 text-xs text-danger">{error}</p>}
      <p className="mt-4 text-xs leading-normal text-muted">{pt.privacy}</p>
    </section>
  );
}
