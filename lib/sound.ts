'use client';

/**
 * Small synthesized sounds (Web Audio, no files to download).
 * Off when the user turned sound off in settings. iOS only lets audio start
 * after a tap, so the context is created on the first touch of the page.
 */

const KEY = 'unlocked:sound';
let ctx: AudioContext | null = null;

export function soundOn(): boolean {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem(KEY) !== 'off';
}

export function setSoundOn(on: boolean) {
  localStorage.setItem(KEY, on ? 'on' : 'off');
}

/** Creates or resumes the audio context. Call from a tap handler. */
export function unlockAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

type Note = { f: number; at: number; dur: number; type?: OscillatorType; gain?: number; slide?: number };

function play(notes: Note[]) {
  if (!soundOn()) return;
  const c = unlockAudio();
  if (!c) return;
  const t0 = c.currentTime + 0.01;
  const master = c.createGain();
  master.gain.value = 0.22;
  master.connect(c.destination);
  for (const n of notes) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = n.type ?? 'sine';
    o.frequency.setValueAtTime(n.f, t0 + n.at);
    if (n.slide) o.frequency.exponentialRampToValueAtTime(n.slide, t0 + n.at + n.dur);
    const peak = n.gain ?? 0.6;
    g.gain.setValueAtTime(0.0001, t0 + n.at);
    g.gain.exponentialRampToValueAtTime(peak, t0 + n.at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + n.dur);
    o.connect(g).connect(master);
    o.start(t0 + n.at);
    o.stop(t0 + n.at + n.dur + 0.02);
  }
}

export const sounds = {
  /** A soft tick when a set is saved. */
  set:   () => play([{ f: 660, at: 0, dur: 0.09, type: 'triangle', gain: 0.5 }, { f: 990, at: 0.06, dur: 0.12, type: 'sine', gain: 0.35 }]),
  /** Rest is over. */
  rest:  () => play([{ f: 880, at: 0, dur: 0.12 }, { f: 880, at: 0.18, dur: 0.16 }]),
  /** Stepper click. */
  tap:   () => play([{ f: 520, at: 0, dur: 0.035, type: 'square', gain: 0.12 }]),
  /** The workout is done: a short rising chord. */
  finish: () => play([
    { f: 523.25, at: 0,    dur: 0.22, type: 'triangle' },
    { f: 659.25, at: 0.09, dur: 0.22, type: 'triangle' },
    { f: 783.99, at: 0.18, dur: 0.26, type: 'triangle' },
    { f: 1046.5, at: 0.28, dur: 0.5,  type: 'sine', gain: 0.45 },
  ]),
  /** A personal best: the finish chord with a sparkle on top. */
  best: () => play([
    { f: 587.33, at: 0,    dur: 0.18, type: 'triangle' },
    { f: 739.99, at: 0.08, dur: 0.18, type: 'triangle' },
    { f: 880,    at: 0.16, dur: 0.2,  type: 'triangle' },
    { f: 1174.7, at: 0.26, dur: 0.55, type: 'sine', gain: 0.5 },
    { f: 1760,   at: 0.4,  dur: 0.3,  type: 'sine', gain: 0.18 },
    { f: 2349.3, at: 0.5,  dur: 0.3,  type: 'sine', gain: 0.12 },
  ]),
  /** Next exercise starts. */
  go:   () => play([{ f: 440, at: 0, dur: 0.1, type: 'triangle', gain: 0.4 }, { f: 660, at: 0.08, dur: 0.16, type: 'triangle', gain: 0.4 }]),
  /** Countdown tick. */
  tick: () => play([{ f: 760, at: 0, dur: 0.05, type: 'sine', gain: 0.25 }]),
  /** Coins in. */
  coin: () => play([{ f: 987.77, at: 0, dur: 0.08, type: 'square', gain: 0.18 }, { f: 1318.5, at: 0.07, dur: 0.28, type: 'square', gain: 0.18 }]),
};
