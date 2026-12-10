import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getUserId } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

// Set once per server instance: the first request after a cold start sees a small age.
const bootedAt = Date.now();
let served = 0;

/**
 * Speed check for the deployed site: where the server runs, how long one
 * database round trip takes, and whether this request hit a cold start.
 * Signed-in users only; shows no data.
 */
export async function GET() {
  const t0 = Date.now();
  const userId = await getUserId();
  const authMs = Date.now() - t0;
  // How the session token is signed: HS* means every check is a network call.
  const supabase = await createSupabaseServerClient();
  const { data: { session } } = await supabase.auth.getSession();
  let tokenAlg = 'none';
  try { tokenAlg = session ? JSON.parse(atob(session.access_token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).alg : 'none'; } catch { tokenAlg = '?'; }
  const c0 = Date.now();
  await supabase.auth.getClaims();
  const claimsMs = Date.now() - c0;
  if (!userId) return NextResponse.json({ error: 'sign in first' }, { status: 401 });

  const pings: number[] = [];
  for (let i = 0; i < 3; i++) {
    const s = Date.now();
    await supabaseAdmin.from('goals').select('id').limit(1);
    pings.push(Date.now() - s);
  }
  served += 1;
  return NextResponse.json({
    serverRegion: process.env.VERCEL_REGION ?? 'local',
    database: new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0].slice(0, 4),
    dbRoundTripMs: pings,
    authCheckMs: authMs,
    tokenAlg,
    fullAuthCheckMs: claimsMs,
    coldStart: served === 1 && Date.now() - bootedAt < 15_000,
    instanceAgeSec: Math.round((Date.now() - bootedAt) / 1000),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
