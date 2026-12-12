'use client';

/**
 * Small synthesized sounds (Web Audio, no files to download).
 *
 * iOS Safari is strict about audio, which is why nothing played before:
 *  - An AudioContext starts "suspended" and only resume() called inside a
 *    tap starts it. Sounds that fire from timers or effects (rest over,
 *    workout done, confetti) were asking a context no tap had ever started.
 *    So `installAudioUnlock()` listens to every tap on the page (capture
 *    phase, before any handler) and starts the context, plus a one-sample
 *    silent buffer, which older iOS versions also need.
 *  - After the app was in the background, or a call or Siri, iOS puts the
 *    context in "interrupted"; the next tap resumes it again.
 *  - Web Audio follows the ring/silent switch. With the default session
 *    ("ambient") sounds mix with the user's music and the switch mutes them.
 *    The "also in silent mode" choice sets navigator.audioSession to
 *    "playback" (Safari 17+), which plays through the switch but pauses
 *    music from other apps while a sound plays, so it is opt-in.
 *
 * Design (see docs/sound-design.md): one warm "ember" palette in D major
 * pentatonic so every sound is consonant with every other, plucked tones
 * with soft attacks, short (most under 0.25s), quiet for frequent actions,
 * bigger only for rare wins, slight random pitch so repeats don't tire,
 * and rising pitch to mark progress (each set done climbs a step).
 */

const KEY = 'unlocked:sound';
const KEY_SILENT = 'unlocked:sound-silent';
const VOLUME = 0.55;

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

export function soundOn(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(KEY) !== 'off';
}

export function setSoundOn(on: boolean) {
  localStorage.setItem(KEY, on ? 'on' : 'off');
}

/** Play even when the phone is on silent (pauses other apps' music while a sound plays). */
export function silentOverride(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(KEY_SILENT) === 'on';
}

export function setSilentOverride(on: boolean) {
  localStorage.setItem(KEY_SILENT, on ? 'on' : 'off');
  applySession();
}

/** Whether this browser can choose to play through the silent switch. */
export function canOverrideSilent(): boolean {
  return typeof navigator !== 'undefined' && 'audioSession' in navigator;
}

function applySession() {
  const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  if (!s) return;
  try { s.type = silentOverride() ? 'playback' : 'ambient'; } catch { /* older Safari */ }
}

/** Creates or resumes the audio context. Works only inside a tap on iOS. */
export function unlockAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    applySession();
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch { ctx = new AC(); }
    // A gentle limiter so stacked sounds never clip on a phone speaker.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4;
    comp.attack.value = 0.003; comp.release.value = 0.15;
    out = ctx.createGain();
    out.gain.value = VOLUME;
    out.connect(comp).connect(ctx.destination);
  }
  if ((ctx.state as string) !== 'running') {
    const mine = ctx;
    void ctx.resume().catch(() => {});
    // Still not running a moment later (a stuck iOS context): start over on the next tap.
    setTimeout(() => { if (ctx === mine && (mine.state as string) !== 'running') dropContext(); }, 400);
    // The silent buffer that iOS wants to see started inside the tap.
    try {
      const b = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = b; src.connect(ctx.destination); src.start(0);
    } catch { /* ignore */ }
  }
  return ctx;
}

/** For the settings test: start audio inside the tap, wait for it, then play. Returns what the engine sees. */
export async function testSound(): Promise<string> {
  const c = unlockAudio();
  if (!c) return 'no-webaudio';
  try { await c.resume(); } catch (e) { return `resume-failed:${(e as Error)?.name ?? '?'}`; }
  if (soundOn() && out) sounds.finish();
  const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession?.type ?? 'none';
  return `${c.state} · ${c.sampleRate} · ${session}`;
}

/** Forget the current context (closed), so the next tap creates a new one. */
function dropContext() {
  const old = ctx;
  ctx = null; out = null; noiseBuf = null;
  if (old) void old.close().catch(() => {});
}

let installed = false;
/** Starts audio on the first tap anywhere, and again after iOS interrupts it. Call once. */
export function installAudioUnlock() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const onGesture = () => { if (soundOn() && (!ctx || (ctx.state as string) !== 'running')) unlockAudio(); };
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
    window.addEventListener(ev, onGesture, { capture: true, passive: true });
  }
  // iOS often leaves a context that was in the background "running" but
  // silent, or stuck "interrupted". Don't trust it: drop it when the page
  // hides, and the next tap builds a fresh one.
  const reset = () => { if (document.visibilityState === 'hidden') dropContext(); };
  document.addEventListener('visibilitychange', reset);
  window.addEventListener('pagehide', dropContext);
  window.addEventListener('pageshow', (e) => { if ((e as PageTransitionEvent).persisted) dropContext(); });
  // Buttons can ask for a sound in markup: <button data-sound="select">.
  window.addEventListener('click', (e) => {
    const el = (e.target as Element | null)?.closest?.('[data-sound]');
    const name = el?.getAttribute('data-sound') as SoundName | null;
    if (name && name in sounds && !(el as HTMLButtonElement).disabled) (sounds[name] as () => void)();
  }, { capture: true, passive: true });
}

// ── Voices ──────────────────────────────────────────────────────────────────

type Play = (c: AudioContext, t: number, o: GainNode) => void;

function play(fn: Play) {
  if (!soundOn()) return;
  const c = ctx ?? unlockAudio();
  if (!c || !out) return;
  const o = out;
  if ((c.state as string) === 'running') { fn(c, c.currentTime + 0.005, o); return; }
  // Not started yet: play only if it starts right away, never a stale sound later.
  const asked = performance.now();
  void c.resume().then(() => { if (performance.now() - asked < 350) fn(c, c.currentTime + 0.005, o); }).catch(() => {});
}

/** ±cents of random detune so a repeated sound is never quite the same. */
const vary = (cents: number) => Math.pow(2, ((Math.random() * 2 - 1) * cents) / 1200);

type Tone = { f: number; at?: number; dur: number; type?: OscillatorType; gain?: number; slide?: number; attack?: number };

function tone(c: AudioContext, t0: number, o: AudioNode, n: Tone) {
  const t = t0 + (n.at ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = n.type ?? 'sine';
  osc.frequency.setValueAtTime(n.f, t);
  if (n.slide) osc.frequency.exponentialRampToValueAtTime(n.slide, t + n.dur);
  const peak = n.gain ?? 0.5;
  const a = n.attack ?? 0.006;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + n.dur);
  osc.connect(g).connect(o);
  osc.start(t);
  osc.stop(t + n.dur + 0.03);
}

/** A soft mallet: a sine with a quick, quieter octave on top (marimba-ish, warm on phone speakers). */
function pluck(c: AudioContext, t0: number, o: AudioNode, f: number, at = 0, dur = 0.22, gain = 0.5) {
  tone(c, t0, o, { f, at, dur, type: 'sine', gain });
  tone(c, t0, o, { f: f * 2, at, dur: dur * 0.45, type: 'sine', gain: gain * 0.35 });
  tone(c, t0, o, { f: f * 4.01, at, dur: 0.03, type: 'sine', gain: gain * 0.12 });
}

/** A bell: inharmonic partials, a longer tail. */
function bell(c: AudioContext, t0: number, o: AudioNode, f: number, at = 0, dur = 0.9, gain = 0.4) {
  tone(c, t0, o, { f, at, dur, gain });
  tone(c, t0, o, { f: f * 2.76, at, dur: dur * 0.5, gain: gain * 0.28 });
  tone(c, t0, o, { f: f * 5.4, at, dur: dur * 0.25, gain: gain * 0.12 });
}

/** Filtered noise sweep: a whoosh or an ignition. */
function whoosh(c: AudioContext, t0: number, o: AudioNode, { at = 0, dur = 0.35, from = 400, to = 3000, gain = 0.25, q = 1.2 } = {}) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = t0 + at;
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass'; bp.Q.value = q;
  bp.frequency.setValueAtTime(from, t);
  bp.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(bp).connect(g).connect(o);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.02);
}

/** Quick high glints after a win. */
function sparkle(c: AudioContext, t0: number, o: AudioNode, at: number, count = 5, gain = 0.12) {
  for (let i = 0; i < count; i++) {
    tone(c, t0, o, { f: P(10 + ((i * 2) % 6)) * vary(15), at: at + i * 0.055 + Math.random() * 0.02, dur: 0.16, gain: gain * (1 - i / (count + 2)) });
  }
}

/** D major pentatonic from D5: P(0)=D5, P(1)=E5, P(2)=F#5, P(3)=A5, P(4)=B5, P(5)=D6 … */
const STEPS = [0, 2, 4, 7, 9];
const P = (i: number) => {
  const oct = Math.floor(i / 5), s = STEPS[((i % 5) + 5) % 5];
  return 587.33 * Math.pow(2, (oct * 12 + s) / 12);
};

// ── The sounds ──────────────────────────────────────────────────────────────

export const sounds = {
  /** Generic soft click (steppers). */
  tap: () => play((c, t, o) => pluck(c, t, o, P(3) * vary(25), 0, 0.06, 0.28)),
  /** + on a stepper: a touch higher. */
  up: () => play((c, t, o) => pluck(c, t, o, P(4) * vary(10), 0, 0.07, 0.28)),
  /** − on a stepper: a touch lower. */
  down: () => play((c, t, o) => pluck(c, t, o, P(2) * vary(10), 0, 0.07, 0.26)),
  /** Picking a chip / option: a small rising pop. */
  select: () => play((c, t, o) => tone(c, t, o, { f: 420 * vary(30), slide: 820, dur: 0.07, gain: 0.3 })),
  /** Opening a sheet or a step forward. */
  open: () => play((c, t, o) => { whoosh(c, t, o, { dur: 0.18, from: 700, to: 2600, gain: 0.12 }); pluck(c, t, o, P(5), 0.06, 0.1, 0.18); }),
  /** Back, cancel, skip: a soft step down, never a "wrong" buzz. */
  back: () => play((c, t, o) => { pluck(c, t, o, P(3), 0, 0.08, 0.22); pluck(c, t, o, P(1), 0.06, 0.12, 0.2); }),
  /** Something to note gently (pain report, not enough embers). */
  soft: () => play((c, t, o) => { tone(c, t, o, { f: 330, dur: 0.18, type: 'triangle', gain: 0.22 }); tone(c, t, o, { f: 277, at: 0.1, dur: 0.24, type: 'triangle', gain: 0.2 }); }),

  /** A set is saved. Climbs one note per set, so the workout audibly builds. */
  set: (n = 1) => play((c, t, o) => {
    const b = Math.min(Math.max(n, 1) - 1, 6);
    pluck(c, t, o, P(b + 1), 0, 0.16, 0.42);
    pluck(c, t, o, P(b + 3), 0.075, 0.3, 0.42);
    tone(c, t, o, { f: P(b + 8), at: 0.14, dur: 0.18, gain: 0.07 });
  }),
  /** Follow-along counter reached the target. */
  reached: () => play((c, t, o) => { pluck(c, t, o, P(5), 0, 0.12, 0.3); pluck(c, t, o, P(7), 0.07, 0.22, 0.3); }),
  /** A personal best: quick arpeggio up, a ringing top note and sparkles. */
  best: () => play((c, t, o) => {
    whoosh(c, t, o, { dur: 0.32, from: 500, to: 5000, gain: 0.14 });
    [3, 5, 7, 8].forEach((i, k) => pluck(c, t, o, P(i), 0.05 + k * 0.07, 0.25, 0.4));
    bell(c, t, o, P(10), 0.35, 1.0, 0.3);
    sparkle(c, t, o, 0.45, 6, 0.12);
  }),

  /** Countdown tick (3, 2, 1). */
  tick: () => play((c, t, o) => { tone(c, t, o, { f: 1250 * vary(8), dur: 0.04, gain: 0.45 }); tone(c, t, o, { f: 2500, dur: 0.015, gain: 0.1 }); }),
  /** Rest is over: two bright bell strikes. */
  rest: () => play((c, t, o) => { bell(c, t, o, P(8), 0, 0.5, 0.36); bell(c, t, o, P(8), 0.17, 0.7, 0.36); }),
  /** Go / next exercise starts. */
  go: () => play((c, t, o) => {
    whoosh(c, t, o, { dur: 0.22, from: 600, to: 3500, gain: 0.12 });
    pluck(c, t, o, P(3), 0.03, 0.12, 0.4);
    pluck(c, t, o, P(5), 0.1, 0.26, 0.42);
  }),

  /** Slide-to-start: a rising note at each quarter of the way. */
  slide: (k = 1) => play((c, t, o) => pluck(c, t, o, P(k * 2 - 1), 0, 0.1, 0.26 + k * 0.04)),
  /** Slide-to-start reached the end: the fire catches. */
  ignite: () => play((c, t, o) => {
    tone(c, t, o, { f: 140, slide: 70, dur: 0.22, gain: 0.45 });
    whoosh(c, t, o, { dur: 0.45, from: 250, to: 4000, gain: 0.22, q: 0.8 });
    [0, 2, 3, 5].forEach((i, k) => pluck(c, t, o, P(i), 0.1 + k * 0.05, 0.4, 0.34));
    sparkle(c, t, o, 0.35, 4, 0.08);
  }),

  /** The workout is done: a small fanfare and a held chord. */
  finish: () => play((c, t, o) => {
    [0, 2, 3, 5].forEach((i, k) => pluck(c, t, o, P(i), k * 0.09, 0.28, 0.42));
    [5, 7, 8].forEach((i) => tone(c, t, o, { f: P(i), at: 0.4, dur: 1.1, type: 'triangle', gain: 0.16, attack: 0.03 }));
    bell(c, t, o, P(10), 0.4, 1.2, 0.22);
    sparkle(c, t, o, 0.55, 5, 0.1);
  }),
  /** A trophy / unlocked skill: the biggest sound in the app, and the rarest. */
  trophy: () => play((c, t, o) => {
    tone(c, t, o, { f: 110, slide: 55, dur: 0.35, gain: 0.5 });
    whoosh(c, t, o, { dur: 0.6, from: 200, to: 6000, gain: 0.2, q: 0.7 });
    [0, 3, 5, 8, 10].forEach((i, k) => pluck(c, t, o, P(i), 0.15 + k * 0.08, 0.3, 0.4));
    [5, 7, 8, 10].forEach((i) => tone(c, t, o, { f: P(i), at: 0.6, dur: 1.5, type: 'triangle', gain: 0.13, attack: 0.05 }));
    bell(c, t, o, P(13), 0.6, 1.5, 0.22);
    sparkle(c, t, o, 0.7, 8, 0.12);
  }),
  /** Embers in: the coin "cha-ching", warm not harsh. */
  coin: () => play((c, t, o) => {
    tone(c, t, o, { f: P(4), dur: 0.07, type: 'triangle', gain: 0.35 });
    tone(c, t, o, { f: P(7), at: 0.07, dur: 0.32, type: 'triangle', gain: 0.35 });
    tone(c, t, o, { f: P(12), at: 0.08, dur: 0.2, gain: 0.08 });
    sparkle(c, t, o, 0.16, 3, 0.07);
  }),
  /** Spent embers in the shop. */
  spend: () => play((c, t, o) => { tone(c, t, o, { f: P(7), dur: 0.06, type: 'triangle', gain: 0.3 }); tone(c, t, o, { f: P(4), at: 0.06, dur: 0.1, type: 'triangle', gain: 0.3 }); pluck(c, t, o, P(8), 0.16, 0.35, 0.3); }),
  /** Upload / send done (proof video, partner nudge). */
  sent: () => play((c, t, o) => { whoosh(c, t, o, { dur: 0.25, from: 900, to: 4000, gain: 0.12 }); pluck(c, t, o, P(5), 0.12, 0.3, 0.35); }),
};

export type SoundName = keyof typeof sounds;
