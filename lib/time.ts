/** The pilot runs in Israel; greetings follow Israel time whatever the server's zone. */
export const APP_TIME_ZONE = 'Asia/Jerusalem';

export function dayPart(now = new Date()): 'morning' | 'afternoon' | 'evening' | 'night' {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: APP_TIME_ZONE }).format(now));
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}

/** m:ss */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Current time in ms. A function so render code reads it once, explicitly. */
export const nowMs = () => Date.now();
