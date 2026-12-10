/**
 * Runs once when each server instance starts. The pilot runs in Israel, so
 * every server-side date ("today", the week, a period's days) follows Israel
 * time even though the host (Vercel) runs in UTC. Node picks up a change to
 * process.env.TZ at runtime; browsers already use the phone's own zone.
 */
export function register() {
  if (typeof process !== 'undefined' && process.env) process.env.TZ = 'Asia/Jerusalem';
}
