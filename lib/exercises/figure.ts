/**
 * The exercise demo figure: a jointed stick figure posed by a few numbers.
 *
 * A pose places the hip and the torso angle, and says where the hands and feet
 * should be. Elbows and knees are solved with two-bone inverse kinematics, so
 * a pull-up keeps its hands on the bar and a squat keeps its feet on the floor
 * while the body moves. The demo animates by blending pose numbers over time
 * and re-solving, all in plain JavaScript: no CSS path animation (which iOS
 * Safari does not support), no video files, no runtime dependency.
 *
 * Pure functions, unit-tested in test/exerciseDemos.test.ts.
 */

export type Pt = [number, number];

/** Segment lengths in the 300×300 demo box (a standing figure is ~200 tall). */
export const LEN = { torso: 72, neck: 19, upperArm: 41, foreArm: 39, thigh: 48, shin: 46, foot: 13, head: 13 } as const;

export type Limb =
  | { to: Pt }               // IK: end (hand / ankle) goes to this point
  | { a: [number, number] }; // FK: absolute angles of the two bones, degrees, 0 = straight down, + = toward the facing side

export type Pose = {
  hip:    Pt;
  /** Hip → shoulder direction in degrees from straight up; + leans toward the facing side. */
  torso:  number;
  /** Head tilt relative to the torso, degrees (default 0). */
  head?:  number;
  armN:   Limb;
  armF:   Limb;
  legN:   Limb;
  legF:   Limb;
  /** Foot angle, degrees from horizontal-forward; + points the toes down (default 0, flat). */
  footN?: number;
  footF?: number;
  /** Length factors, to fake depth in a front view (a push-up seen from the head). */
  tl?: number;
  ll?: number;
};

export type Hints = {
  /** Which way elbows / knees bend, as a direction the joint prefers to sit toward. */
  elbow?:  Pt;
  knee?:   Pt;
  elbowF?: Pt;
  kneeF?:  Pt;
};

export type View = 'side' | 'front';

export type Solved = {
  hipN: Pt; hipF: Pt; shN: Pt; shF: Pt; neck: Pt; headC: Pt;
  elbowN: Pt; handN: Pt; elbowF: Pt; handF: Pt;
  kneeN: Pt; ankleN: Pt; toeN: Pt; kneeF: Pt; ankleF: Pt; toeF: Pt;
};

const rad = (d: number) => (d * Math.PI) / 180;
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
const mul = (a: Pt, k: number): Pt => [a[0] * k, a[1] * k];
const len = (a: Pt) => Math.hypot(a[0], a[1]);

/** Unit vector for an angle measured from straight DOWN, + toward the facing side. */
function down(deg: number, face: number): Pt {
  return [Math.sin(rad(deg)) * face, Math.cos(rad(deg))];
}

/**
 * Two-bone IK: from root, bones l1 and l2, reach for target. Of the two
 * solutions, the joint that sits further along `hint` wins. An unreachable
 * target straightens the limb toward it.
 */
export function ik(root: Pt, target: Pt, l1: number, l2: number, hint: Pt): { joint: Pt; end: Pt } {
  const d = sub(target, root);
  let dist = len(d);
  if (dist < 1e-6) return { joint: add(root, mul(hint, l1 / (len(hint) || 1))), end: root };
  const u = mul(d, 1 / dist);
  const max = l1 + l2 - 0.01, min = Math.abs(l1 - l2) + 0.01;
  dist = Math.min(max, Math.max(min, dist));
  const end = add(root, mul(u, dist));
  const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const mid = add(root, mul(u, a));
  const perp: Pt = [-u[1], u[0]];
  const j1 = add(mid, mul(perp, h)), j2 = add(mid, mul(perp, -h));
  const dot = (p: Pt) => (p[0] - mid[0]) * hint[0] + (p[1] - mid[1]) * hint[1];
  return { joint: dot(j1) >= dot(j2) ? j1 : j2, end };
}

function limb(root: Pt, l: Limb, l1: number, l2: number, hint: Pt, face: number): { joint: Pt; end: Pt } {
  if ('to' in l) return ik(root, l.to, l1, l2, hint);
  const joint = add(root, mul(down(l.a[0], face), l1));
  return { joint, end: add(joint, mul(down(l.a[1], face), l2)) };
}

/** Solves a pose into joint positions. `face` is +1 (facing right) or −1. */
export function solve(p: Pose, view: View, face: number, hints: Hints = {}): Solved {
  const sideways = view === 'side';
  // Shoulder and hip width: zero from the side, spread from the front.
  const sw = sideways ? 0 : 17, hw = sideways ? 0 : 9;
  const up: Pt = [Math.sin(rad(p.torso)) * face, -Math.cos(rad(p.torso))];
  const across: Pt = [-up[1], up[0]];   // perpendicular to the torso
  const shC = add(p.hip, mul(up, LEN.torso * (p.tl ?? 1)));
  const shN = add(shC, mul(across, sw)), shF = add(shC, mul(across, -sw));
  const hipN = add(p.hip, mul(across, hw)), hipF = add(p.hip, mul(across, -hw));
  const headDir: Pt = (() => {
    const a = rad(p.torso + (p.head ?? 0));
    return [Math.sin(a) * face, -Math.cos(a)];
  })();
  const neck = add(shC, mul(up, 4));
  const headC = add(neck, mul(headDir, LEN.neck));

  const elbowHint: Pt = hints.elbow ?? (sideways ? [-face, 0.2] : [1, 0]);
  const kneeHint:  Pt = hints.knee  ?? (sideways ? [face, 0] : [1, 0]);
  const elbowHintF: Pt = hints.elbowF ?? (sideways ? elbowHint : [-elbowHint[0], elbowHint[1]]);
  const kneeHintF:  Pt = hints.kneeF  ?? (sideways ? kneeHint : [-kneeHint[0], kneeHint[1]]);

  const aN = limb(shN, p.armN, LEN.upperArm, LEN.foreArm, elbowHint, face);
  const aF = limb(shF, p.armF, LEN.upperArm, LEN.foreArm, elbowHintF, face);
  const ll = p.ll ?? 1;
  const lN = limb(hipN, p.legN, LEN.thigh * ll, LEN.shin * ll, kneeHint, face);
  const lF = limb(hipF, p.legF, LEN.thigh * ll, LEN.shin * ll, kneeHintF, face);

  const toe = (ankle: Pt, deg: number | undefined, side: number): Pt => {
    if (!sideways) return add(ankle, [side * 6, 4]);
    const a = rad(deg ?? 0);
    return add(ankle, [Math.cos(a) * face * LEN.foot, Math.sin(a) * LEN.foot]);
  };

  return {
    hipN, hipF, shN, shF, neck, headC,
    elbowN: aN.joint, handN: aN.end, elbowF: aF.joint, handF: aF.end,
    kneeN: lN.joint, ankleN: lN.end, toeN: toe(lN.end, p.footN, 1),
    kneeF: lF.joint, ankleF: lF.end, toeF: toe(lF.end, p.footF, -1),
  };
}

// ── Blending ────────────────────────────────────────────────────────────────

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

function lerpLimb(a: Limb, b: Limb, t: number): Limb {
  if ('to' in a && 'to' in b) return { to: lerpPt(a.to, b.to, t) };
  if ('a' in a && 'a' in b) return { a: [lerp(a.a[0], b.a[0], t), lerp(a.a[1], b.a[1], t)] };
  return t < 0.5 ? a : b;
}

/** Blends two poses; t in [0, 1]. */
export function blend(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: lerpPt(a.hip, b.hip, t),
    torso: lerp(a.torso, b.torso, t),
    head: lerp(a.head ?? 0, b.head ?? 0, t),
    armN: lerpLimb(a.armN, b.armN, t),
    armF: lerpLimb(a.armF, b.armF, t),
    legN: lerpLimb(a.legN, b.legN, t),
    legF: lerpLimb(a.legF, b.legF, t),
    footN: lerp(a.footN ?? 0, b.footN ?? 0, t),
    footF: lerp(a.footF ?? 0, b.footF ?? 0, t),
    tl: lerp(a.tl ?? 1, b.tl ?? 1, t),
    ll: lerp(a.ll ?? 1, b.ll ?? 1, t),
  };
}

/** Smooth start and stop, like a controlled rep. */
export const ease = (t: number) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, t))) / 2;

// ── Drawing helpers ─────────────────────────────────────────────────────────

const f = (n: number) => Math.round(n * 10) / 10;
export const pathOf = (...pts: Pt[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join(' ');

/** A weight drawn at a hand: a dumbbell, a barbell plate (side view) or a kettlebell. */
export function heldPath(hand: Pt, kind: 'db' | 'bb' | 'kb' | undefined): string {
  if (!kind) return '';
  const [x, y] = hand;
  if (kind === 'db') return `M${f(x - 10)} ${f(y)} H${f(x + 10)} M${f(x - 10)} ${f(y - 7)} V${f(y + 7)} M${f(x + 10)} ${f(y - 7)} V${f(y + 7)}`;
  if (kind === 'bb') return `M${f(x - 17)} ${f(y)} a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0`;
  return `M${f(x - 5)} ${f(y + 2)} Q${f(x)} ${f(y - 6)} ${f(x + 5)} ${f(y + 2)} M${f(x - 9)} ${f(y + 13)} a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0`;
}

/** The SVG path data of each drawn part. */
export function parts(s: Solved, held?: { kind: 'db' | 'bb' | 'kb'; hands?: 'both' | 'near' }) {
  return {
    heldN:  heldPath(s.handN, held?.kind),
    heldF:  held?.hands === 'near' ? '' : heldPath(s.handF, held?.kind),
    legF:   pathOf(s.hipF, s.kneeF, s.ankleF, s.toeF),
    armF:   pathOf(s.shF, s.elbowF, s.handF),
    torso:  pathOf(s.hipN[0] === s.hipF[0] && s.hipN[1] === s.hipF[1] ? s.hipN : mid(s.hipN, s.hipF), mid(s.shN, s.shF)),
    hips:   pathOf(s.hipN, s.hipF),
    shoulders: pathOf(s.shN, s.shF),
    legN:   pathOf(s.hipN, s.kneeN, s.ankleN, s.toeN),
    armN:   pathOf(s.shN, s.elbowN, s.handN),
    thighN: pathOf(s.hipN, s.kneeN),
    thighF: pathOf(s.hipF, s.kneeF),
    shinN:  pathOf(s.kneeN, s.ankleN),
    shinF:  pathOf(s.kneeF, s.ankleF),
    uarmN:  pathOf(s.shN, s.elbowN),
    uarmF:  pathOf(s.shF, s.elbowF),
    farmN:  pathOf(s.elbowN, s.handN),
    farmF:  pathOf(s.elbowF, s.handF),
    core:   pathOf(mid(s.hipN, s.hipF), lerpPt(mid(s.hipN, s.hipF), mid(s.shN, s.shF), 0.55)),
    chest:  pathOf(lerpPt(mid(s.hipN, s.hipF), mid(s.shN, s.shF), 0.55), mid(s.shN, s.shF)),
    head:   { cx: f(s.headC[0]), cy: f(s.headC[1]) },
  };
}

function mid(a: Pt, b: Pt): Pt { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
