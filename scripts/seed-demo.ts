/**
 * Demo history for local development and screenshots (never run against
 * production). Gives Rois ~11 weeks of finished workouts on his training
 * days with a rising pull-up curve, and pairs him with MayaStrong as
 * training partners with her own history. Safe to re-run: it clears the
 * demo users' workouts, attempts and partnerships first.
 *
 *   npm run seed && npm run seed:demo
 */
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: resolve(process.cwd(), '.env.local') });
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
if (!url || !key) { console.error('Missing env vars in .env.local'); process.exit(1); }
if (!/127\.0\.0\.1|localhost/.test(url)) { console.error('Refusing to seed demo data outside a local Supabase.'); process.exit(1); }

const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
const DAY = 86_400_000;

async function userId(username: string): Promise<string> {
  const { data } = await db.from('profiles').select('id').eq('username', username).single();
  if (!data) throw new Error(`No user ${username}; run npm run seed first`);
  return data.id;
}

async function reset(id: string) {
  await db.from('workouts').delete().eq('user_id', id);
  await db.from('attempts').delete().eq('user_id', id);
  await db.from('partnerships').delete().or(`inviter_id.eq.${id},invitee_id.eq.${id}`);
}

/** Dates (local noon) of the given weekdays from `weeks` weeks ago up to today. */
function trainingDates(days: number[], weeks: number, skipToday = true): Date[] {
  const out: Date[] = [];
  const today = new Date(); today.setHours(18, 30, 0, 0);
  for (let back = weeks * 7; back >= (skipToday ? 1 : 0); back--) {
    const d = new Date(today.getTime() - back * DAY);
    if (days.includes(d.getDay())) out.push(d);
  }
  return out;
}

type Ex = { id: string; goal: string; from: number; to: number; rest: number };

async function addWorkouts(uid: string, dates: Date[], exercises: Ex[]) {
  for (const [i, finish] of dates.entries()) {
    const progress = dates.length > 1 ? i / (dates.length - 1) : 1;
    const start = new Date(finish.getTime() - 42 * 60_000);
    const { data: w, error } = await db.from('workouts').insert({
      user_id: uid, scheduled_date: finish.toISOString().slice(0, 10), status: 'completed',
      started_at: start.toISOString(), finished_at: finish.toISOString(), generator: 'rules',
      feedback: i % 4 === 0 ? 'easy' : 'ok', explanation: 'Demo history',
    }).select('id').single();
    if (error || !w) throw error;
    for (const [k, ex] of exercises.entries()) {
      const best = Math.round(ex.from + (ex.to - ex.from) * progress);
      const { data: we } = await db.from('workout_exercises').insert({
        workout_id: w.id, position: (k + 1) * 10, exercise_id: ex.id, goal_id: ex.goal, planned_sets: 3,
        target_min: 1, target_max: 50, rest_seconds: ex.rest, status: 'done',
      }).select('id').single();
      const values = [Math.max(1, best - 3), Math.max(1, best - 2), best];
      await db.from('workout_sets').insert(values.map((v, s) => ({
        workout_exercise_id: we!.id, set_number: s + 1, planned_value: v, actual_value: v,
        logged_at: new Date(start.getTime() + (k * 12 + s * 4 + 4) * 60_000).toISOString(),
      })));
    }
  }
}

async function main() {
  const rois = await userId('Rois');
  const maya = await userId('MayaStrong');
  await reset(rois); await reset(maya);

  // Rois: Sun/Tue/Thu, pull-ups 18 → 28 over 11 weeks, plus squats and dips.
  await addWorkouts(rois, trainingDates([0, 2, 4], 11), [
    { id: 'pullup', goal: 'pullups', from: 18, to: 28, rest: 150 },
    { id: 'box_squat', goal: 'squats', from: 14, to: 20, rest: 60 },
    { id: 'bench_dip', goal: 'dips', from: 9, to: 15, rest: 60 },
  ]);

  // Maya: same plan size, a week behind on her plan this week.
  await db.from('user_schedules').upsert({ user_id: maya, training_days: [1, 3, 5], session_minutes: 40 });
  await addWorkouts(maya, trainingDates([1, 3, 5], 9), [
    { id: 'pushup', goal: 'pushups', from: 10, to: 22, rest: 90 },
    { id: 'bodyweight_squat', goal: 'squats', from: 20, to: 35, rest: 60 },
  ]);

  await db.from('partnerships').insert({
    inviter_id: rois, invitee_id: maya, status: 'active',
    created_at: new Date(Date.now() - 60 * DAY).toISOString(), accepted_at: new Date(Date.now() - 59 * DAY).toISOString(),
  });
  console.log('Demo history ready: Rois ↔ MayaStrong');
}

main().catch((e) => { console.error(e); process.exit(1); });
