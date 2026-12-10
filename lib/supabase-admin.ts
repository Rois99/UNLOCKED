/**
 * Server-only Supabase admin client.
 * Uses the service role key — bypasses RLS.
 *
 * ⚠️  NEVER import this file in 'use client' components or pages.
 *     Only use in: scripts, API routes, and Server Actions.
 */
import { createClient } from '@supabase/supabase-js';

const url            = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Local performance check only: DB_DELAY_MS adds a fake network delay to
// every database call, so the number of sequential round trips shows up in
// page time the way it does in production. DB_TRACE logs each call.
const delay = Number(process.env.DB_DELAY_MS ?? 0);
const trace = process.env.DB_TRACE === '1';
const tracedFetch: typeof fetch = async (input, init) => {
  const t0 = Date.now();
  if (delay > 0) await new Promise((r) => setTimeout(r, delay));
  const res = await fetch(input, init);
  if (trace) console.log(`[db] ${t0 % 100000} +${Date.now() - t0}ms ${String(input).replace(url, '').slice(0, 90)}`);
  return res;
};

export const supabaseAdmin = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
  ...(delay > 0 || trace ? { global: { fetch: tracedFetch } } : {}),
});
