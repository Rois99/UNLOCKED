/**
 * Where a demo is at a given moment: the blended pose, the phase (and its
 * cue word), whether the muscles are working, and how many reps have passed.
 * Pure, so the server can render the first frame and tests can check it.
 */
import { blend, ease, type Pose } from './figure';
import type { Demo, Phase } from './demos';
import { cycleSeconds } from './demos';

export type Frame = { pose: Pose; phase: number; cue: Phase['cue']; on: boolean; reps: number; progress: number };

export function sample(d: Demo, seconds: number): Frame {
  const total = cycleSeconds(d);
  const repsPerCycle = d.phases.filter((p) => p.rep).length || 1;
  const cycles = Math.floor(seconds / total);
  let t = seconds - cycles * total;
  let reps = cycles * repsPerCycle;
  for (let i = 0; i < d.phases.length; i++) {
    const p = d.phases[i];
    if (t <= p.s || i === d.phases.length - 1) {
      const from = d.poses[d.phases[(i - 1 + d.phases.length) % d.phases.length].to];
      const k = p.s > 0 ? Math.min(1, t / p.s) : 1;
      return { pose: blend(from, d.poses[p.to], ease(k)), phase: i, cue: p.cue, on: !!p.on, reps, progress: k };
    }
    t -= p.s;
    if (p.rep) reps++;
  }
  /* c8 ignore next */
  return { pose: d.poses[0], phase: 0, cue: d.phases[0].cue, on: false, reps, progress: 0 };
}

/** The pose the figure rests in when it is not moving: the hardest point of the rep. */
export function stillPose(d: Demo): Pose {
  const work = d.phases.find((p) => p.cue === 'hold') ?? d.phases.find((p) => p.on) ?? d.phases[0];
  return d.poses[work.to];
}
