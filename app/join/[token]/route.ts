import { NextResponse, type NextRequest } from 'next/server';
import { getUserId } from '@/lib/auth';
import { INVITE_COOKIE, readInvite } from '@/lib/social/invites';

/**
 * An invite link from WhatsApp. Keeps the token in a cookie for a week, then
 * sends the person to the partner screen to accept (signing up first if needed).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await readInvite(token);
  const userId = await getUserId();
  const to = !invite ? '/partner?e=invite' : userId ? '/partner' : '/register';
  const res = NextResponse.redirect(new URL(to, req.url));
  if (invite) {
    res.cookies.set(INVITE_COOKIE, invite.token, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 86_400, path: '/' });
  }
  return res;
}
