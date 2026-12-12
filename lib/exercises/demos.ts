/**
 * The motion of every exercise in the library: key poses, the props around
 * the figure, the tempo, and which body parts light up while they work.
 *
 * Coordinates are in the 300×300 demo box, floor at y = 286 (ankles at 281).
 * Side views face right. See lib/exercises/figure.ts for the pose model.
 */
import type { Hints, Pose, Pt, View } from './figure';

/** The word shown over the figure in each phase of a rep. */
export type Cue =
  | 'pull' | 'push' | 'lower' | 'hold' | 'breathe' | 'squat' | 'stand' | 'jump' | 'land'
  | 'lift' | 'stepBack' | 'stepIn' | 'squeeze' | 'raise' | 'lean' | 'shift' | 'jumpUp' | 'tuck';

export type Phase = { cue: Cue; to: number; s: number; on?: boolean; rep?: boolean };

export type Prop =
  | { t: 'bar'; x: number; y: number; w?: number }          // pull-up bar seen from the side
  | { t: 'barEnd'; x: number; y: number }                    // bar seen end-on
  | { t: 'pbars'; x1: number; x2: number; y: number }       // parallel bars from the side
  | { t: 'lowbar'; x: number; y: number }                    // low bar on posts (rows, straight-bar dip)
  | { t: 'bench'; x1: number; x2: number; y: number }
  | { t: 'wall'; x: number }
  | { t: 'rings'; x: number; y: number }
  | { t: 'incline'; x1: number; y1: number; x2: number; y2: number };  // a sloped backrest

/** A weight in the hands, drawn where the hands are every frame. */
export type Held = { kind: 'db' | 'bb' | 'kb'; hands?: 'both' | 'near' };

/** Body parts that light up: they map onto both sides of the figure. */
export type Glow = 'uarm' | 'farm' | 'chest' | 'core' | 'thigh' | 'shin';

export type Demo = {
  view:   View;
  props:  Prop[];
  poses:  Pose[];
  phases: Phase[];
  glow:   Glow[];
  hints?: Hints;
  /** Dumbbells, a barbell or a kettlebell in the hands. */
  held?:  Held;
  /** Seconds up · hold · down, for rep exercises; null for holds. */
  tempo:  [number, number, number] | null;
};

const rad = (d: number) => (d * Math.PI) / 180;
const FLOOR = 281;

/** A point `d` away from `o`, `deg` above horizontal toward the facing side. */
const along = (o: Pt, deg: number, d: number): Pt => [o[0] + Math.cos(rad(deg)) * d, o[1] - Math.sin(rad(deg)) * d];

/** Hip and torso for a body held straight from an anchor (ankle or knee) at `th` degrees. */
const straight = (anchor: Pt, th: number, toHip = 94): Pick<Pose, 'hip' | 'torso'> => ({ hip: along(anchor, th, toHip), torso: 90 - th });

/** Hip that puts the shoulder at `sh` for a given torso angle (side view, facing right). */
const hipUnder = (sh: Pt, torso: number, tl = 72): Pt => [sh[0] - Math.sin(rad(torso)) * tl, sh[1] + Math.cos(rad(torso)) * tl];

const to = (x: number, y: number) => ({ to: [x, y] as Pt });
const fk = (a: number, b: number) => ({ a: [a, b] as [number, number] });

// ── Repeating phase patterns ────────────────────────────────────────────────
const pullReps = (down = 2): Phase[] => [
  { cue: 'pull', to: 1, s: 1, on: true },
  { cue: 'hold', to: 1, s: 1, on: true },
  { cue: 'lower', to: 0, s: down, on: true },
  { cue: 'breathe', to: 0, s: 0.6, rep: true },
];
const pushReps = (down = 2, pause = 0.4): Phase[] => [
  { cue: 'lower', to: 1, s: down, on: true },
  { cue: 'hold', to: 1, s: pause, on: true },
  { cue: 'push', to: 0, s: 1, on: true },
  { cue: 'breathe', to: 0, s: 0.6, rep: true },
];
const squatReps = (down = 2): Phase[] => [
  { cue: 'squat', to: 1, s: down, on: true },
  { cue: 'hold', to: 1, s: 0.4, on: true },
  { cue: 'stand', to: 0, s: 1, on: true },
  { cue: 'breathe', to: 0, s: 0.6, rep: true },
];
const holdBreath: Phase[] = [
  { cue: 'hold', to: 1, s: 2, on: true },
  { cue: 'breathe', to: 0, s: 2, on: true, rep: true },
];

// ── Pull-up bar family ──────────────────────────────────────────────────────
const BAR_Y = 30;
const BAR: Prop = { t: 'bar', x: 150, y: BAR_Y, w: 96 };
const hands = { armN: to(153, BAR_Y), armF: to(147, BAR_Y) };
const hangLegs = { legN: fk(8, -22), legF: fk(4, -30) };
const HANG: Pose = { hip: hipUnder([141, BAR_Y + 80], -4), torso: -4, ...hands, ...hangLegs };
const TOP: Pose = { hip: hipUnder([127, 48], -10), torso: -10, ...hands, ...hangLegs };
const pullHints: Hints = { elbow: [0.35, 1] };

const pullup: Demo = { view: 'side', props: [BAR], poses: [HANG, TOP], phases: pullReps(), glow: ['uarm', 'farm', 'chest'], hints: pullHints, tempo: [1, 1, 2] };

const chinup: Demo = {
  ...pullup,
  poses: [HANG, { ...TOP, hip: hipUnder([136, 46], -4), torso: -4 }],
  hints: { elbow: [0.6, 1] },
};

const negativePullup: Demo = {
  ...pullup,
  poses: [HANG, TOP, { ...HANG, legN: fk(0, 0), legF: fk(0, 0), hip: [HANG.hip[0], HANG.hip[1] + 4] }],
  phases: [
    { cue: 'jumpUp', to: 1, s: 0.6 },
    { cue: 'hold', to: 1, s: 1, on: true },
    { cue: 'lower', to: 0, s: 4, on: true },
    { cue: 'breathe', to: 0, s: 0.8, rep: true },
  ],
  tempo: [0, 1, 4],
};

const lsitLegs = { legN: fk(88, 90), legF: fk(86, 88) };
const lSitPullup: Demo = {
  ...pullup,
  poses: [{ ...HANG, ...lsitLegs, torso: -12, hip: hipUnder([138, BAR_Y + 79], -12) }, { ...TOP, ...lsitLegs, torso: -14, hip: hipUnder([130, 46], -14) }],
  glow: ['uarm', 'chest', 'core'],
};

const chestToBar: Demo = {
  ...pullup,
  poses: [HANG, { ...TOP, torso: -24, hip: hipUnder([140, 36], -24), head: -14 }],
  phases: [
    { cue: 'pull', to: 1, s: 0.7, on: true },
    { cue: 'hold', to: 1, s: 0.6, on: true },
    { cue: 'lower', to: 0, s: 2, on: true },
    { cue: 'breathe', to: 0, s: 0.6, rep: true },
  ],
  tempo: [1, 1, 2],
};

const scapPull: Demo = {
  ...pullup,
  poses: [{ ...HANG, hip: [HANG.hip[0], HANG.hip[1] + 4] }, { ...HANG, torso: -8, hip: hipUnder([140, BAR_Y + 78], -8), head: 6 }],
  phases: [
    { cue: 'squeeze', to: 1, s: 1, on: true },
    { cue: 'hold', to: 1, s: 1, on: true },
    { cue: 'lower', to: 0, s: 1.5 },
    { cue: 'breathe', to: 0, s: 0.6, rep: true },
  ],
  glow: ['chest'],
};

const deadHang: Demo = {
  ...pullup,
  poses: [HANG, { ...HANG, hip: [HANG.hip[0] + 1, HANG.hip[1] - 2] }],
  phases: holdBreath,
  glow: ['farm', 'chest'],
  tempo: null,
};

const kneeRaise: Demo = {
  ...pullup,
  poses: [HANG, { ...HANG, torso: -14, hip: hipUnder([140, BAR_Y + 79], -14), legN: fk(118, 10), legF: fk(114, 4) }],
  phases: [
    { cue: 'raise', to: 1, s: 1, on: true },
    { cue: 'hold', to: 1, s: 0.6, on: true },
    { cue: 'lower', to: 0, s: 2, on: true },
    { cue: 'breathe', to: 0, s: 0.6, rep: true },
  ],
  glow: ['core', 'thigh'],
};

const legRaise: Demo = {
  ...kneeRaise,
  poses: [{ ...HANG, legN: fk(2, 2), legF: fk(0, 0) }, { ...HANG, torso: -16, hip: hipUnder([139, BAR_Y + 78], -16), legN: fk(96, 96), legF: fk(94, 94) }],
};

// Front views of the bar: wide, archer.
const FRONT_BAR: Prop = { t: 'bar', x: 150, y: BAR_Y, w: 170 };
const frontHang = (hw: number, shY: number): Pose => ({
  hip: [150, shY + 72], torso: 0, armN: to(150 + hw, BAR_Y), armF: to(150 - hw, BAR_Y),
  legN: to(158, shY + 72 + 90), legF: to(142, shY + 72 + 90),
});
const wideBottom = frontHang(56, BAR_Y + Math.sqrt(80 ** 2 - 39 ** 2));
const widePullup: Demo = {
  view: 'front', props: [FRONT_BAR],
  poses: [wideBottom, { ...frontHang(56, 46), legN: to(158, 46 + 72 + 88), legF: to(142, 46 + 72 + 88) }],
  phases: pullReps(), glow: ['uarm', 'chest'], hints: { elbow: [0.35, 1] }, tempo: [1, 1, 2],
};

const archerBottom = frontHang(64, BAR_Y + Math.sqrt(80 ** 2 - 47 ** 2));
const archerSide = (dir: 1 | -1): Pose => ({
  ...archerBottom,
  hip: [150 + dir * 34, 50 + 72], torso: dir * 6,
  legN: to(150 + dir * 34 + 10, 50 + 72 + 90), legF: to(150 + dir * 34 - 6, 50 + 72 + 90),
});
const archerPullup: Demo = {
  view: 'front', props: [FRONT_BAR],
  poses: [archerBottom, archerSide(1), archerSide(-1)],
  phases: [
    { cue: 'pull', to: 1, s: 1.1, on: true },
    { cue: 'hold', to: 1, s: 0.6, on: true },
    { cue: 'lower', to: 0, s: 2, on: true },
    { cue: 'pull', to: 2, s: 1.1, on: true },
    { cue: 'hold', to: 2, s: 0.6, on: true },
    { cue: 'lower', to: 0, s: 2, on: true, rep: true },
  ],
  glow: ['uarm', 'chest'], hints: { elbow: [0.35, 1] }, tempo: [1, 1, 2],
};

// Commando: seen from the side, hands one in front of the other along the bar,
// head passing the bar on alternating sides.
const commandoHands = { armN: to(160, BAR_Y), armF: to(140, BAR_Y) };
const commandoPullup: Demo = {
  view: 'side', props: [{ ...BAR, w: 110 }],
  poses: [
    { ...HANG, ...commandoHands },
    { ...TOP, ...commandoHands, head: 14 },
    { ...TOP, ...commandoHands, head: -14, torso: -4, hip: hipUnder([131, 48], -4) },
  ],
  phases: [
    { cue: 'pull', to: 1, s: 1, on: true },
    { cue: 'lower', to: 0, s: 2, on: true, rep: true },
    { cue: 'pull', to: 2, s: 1, on: true },
    { cue: 'lower', to: 0, s: 2, on: true, rep: true },
  ],
  glow: ['uarm', 'chest', 'core'], hints: pullHints, tempo: [1, 0, 2],
};

// Australian row: body straight from the heels, pivoting toward a low bar.
const ROW_BAR: Pt = [175, 140];
const rowAnkle: Pt = [60, 276];
const rowPose = (th: number): Pose => ({
  ...straight(rowAnkle, th), armN: to(ROW_BAR[0] + 2, ROW_BAR[1]), armF: to(ROW_BAR[0] - 2, ROW_BAR[1]),
  legN: to(...rowAnkle), legF: to(rowAnkle[0] - 2, rowAnkle[1]), footN: -70, footF: -70,
});
const australianRow: Demo = {
  view: 'side', props: [{ t: 'lowbar', x: ROW_BAR[0], y: ROW_BAR[1] }],
  poses: [rowPose(25), rowPose(49)],
  phases: pullReps(), glow: ['uarm', 'chest'], hints: { elbow: [-0.3, 1] }, tempo: [1, 1, 2],
};

// ── Dip family ──────────────────────────────────────────────────────────────
const PB_Y = 150;
const PBARS: Prop = { t: 'pbars', x1: 108, x2: 196, y: PB_Y };
const dipHands = { armN: to(152, PB_Y), armF: to(148, PB_Y) };
const dipLegs = { legN: fk(12, -48), legF: fk(6, -58) };
const DIP_TOP: Pose = { hip: hipUnder([151, PB_Y - 80], 8), torso: 8, ...dipHands, ...dipLegs };
const DIP_LOW: Pose = { hip: hipUnder([160, PB_Y - 36], 26), torso: 26, ...dipHands, ...dipLegs };
const dipHints: Hints = { elbow: [-1, 0.1] };

const dip: Demo = { view: 'side', props: [PBARS], poses: [DIP_TOP, DIP_LOW], phases: pushReps(2, 0.4), glow: ['uarm', 'chest'], hints: dipHints, tempo: [1, 0, 2] };

const negativeDip: Demo = {
  ...dip,
  poses: [DIP_TOP, DIP_LOW, { ...DIP_LOW, hip: [DIP_LOW.hip[0], DIP_LOW.hip[1] + 4], legN: fk(4, 0), legF: fk(0, 4) }],
  phases: [
    { cue: 'lower', to: 1, s: 4, on: true },
    { cue: 'stepIn', to: 2, s: 0.6 },
    { cue: 'jumpUp', to: 0, s: 0.8 },
    { cue: 'breathe', to: 0, s: 0.6, rep: true },
  ],
  tempo: [0, 0, 4],
};

const supportHold: Demo = {
  ...dip, poses: [DIP_TOP, { ...DIP_TOP, hip: [DIP_TOP.hip[0], DIP_TOP.hip[1] - 2] }], phases: holdBreath, tempo: null,
};

const tuckLegs = { legN: fk(108, 12), legF: fk(104, 6) };
const tuckHold: Demo = {
  ...supportHold,
  poses: [{ ...DIP_TOP, ...tuckLegs, torso: -4, hip: hipUnder([150, PB_Y - 80], -4) }, { ...DIP_TOP, ...tuckLegs, torso: -4, hip: hipUnder([150, PB_Y - 82], -4) }],
  glow: ['core', 'uarm'],
};

const lSitBars: Demo = {
  ...supportHold,
  poses: [{ ...DIP_TOP, ...lsitLegs, torso: -8, hip: hipUnder([149, PB_Y - 80], -8) }, { ...DIP_TOP, ...lsitLegs, torso: -8, hip: hipUnder([149, PB_Y - 82], -8) }],
  glow: ['core', 'thigh', 'uarm'],
};

const ringDip: Demo = { ...dip, props: [{ t: 'rings', x: 150, y: PB_Y }], hints: { elbow: [-1, 0.25] } };

const hipLiftTuck: Pose = { ...DIP_TOP, torso: -2, hip: hipUnder([150, PB_Y - 80], -2), legN: to(170, PB_Y - 6), legF: to(166, PB_Y - 2) };
const hipLiftUp: Pose = {
  ...DIP_TOP, torso: 78, hip: hipUnder(along([150, PB_Y], 72, 80), 78),
  legN: to(150, 112), legF: to(146, 116),
};
const barHipLift: Demo = {
  view: 'side', props: [PBARS], poses: [hipLiftTuck, hipLiftUp],
  phases: [
    { cue: 'lean', to: 1, s: 1.4, on: true },
    { cue: 'hold', to: 1, s: 1, on: true },
    { cue: 'lower', to: 0, s: 2, on: true },
    { cue: 'breathe', to: 0, s: 0.6, rep: true },
  ],
  glow: ['core', 'uarm'], hints: { elbow: [-1, 0], knee: [1, -1] }, tempo: [1, 1, 2],
};

const SB_Y = 128;
const sbarTop: Pose = { hip: hipUnder([160, SB_Y - 78], 20), torso: 20, armN: to(152, SB_Y), armF: to(148, SB_Y), legN: fk(16, -30), legF: fk(10, -38) };
const sbarLow: Pose = { ...sbarTop, hip: hipUnder([168, SB_Y - 22], 44), torso: 44, legN: fk(30, -20), legF: fk(24, -28) };
const straightBarDip: Demo = {
  view: 'side', props: [{ t: 'lowbar', x: 150, y: SB_Y }], poses: [sbarTop, sbarLow],
  phases: pushReps(2, 0.3), glow: ['uarm', 'chest'], hints: { elbow: [-1, 0] }, tempo: [1, 0, 2],
};

// Bench dip: hands on a bench behind, feet forward on the floor.
const BD_Y = 206;
const benchDipTop: Pose = { hip: hipUnder([122, BD_Y - 79], 2), torso: 2, armN: to(116, BD_Y), armF: to(112, BD_Y), legN: to(186, FLOOR), legF: to(182, FLOOR) };
const benchDipLow: Pose = { ...benchDipTop, hip: hipUnder([132, BD_Y - 40], 12), torso: 12 };
const benchDip: Demo = {
  view: 'side', props: [{ t: 'bench', x1: 52, x2: 120, y: BD_Y }], poses: [benchDipTop, benchDipLow],
  phases: pushReps(2, 0.3), glow: ['uarm', 'chest'], hints: { elbow: [-1, 0] }, tempo: [1, 0, 2],
};

// Pike push-ups: hips high, head lowers in front of the hands.
const pikeTop: Pose = { hip: [138, 194], torso: 100, head: 20, armN: to(218, FLOOR), armF: to(214, FLOOR), legN: to(108, FLOOR), legF: to(104, FLOOR), footN: 10, footF: 10 };
const pikeLow: Pose = { ...pikeTop, hip: [146, 198], torso: 138, head: 10 };
const pikePushup: Demo = {
  view: 'side', props: [], poses: [pikeTop, pikeLow],
  phases: pushReps(2, 0.3), glow: ['uarm', 'chest'], hints: { elbow: [-1, -0.4] }, tempo: [1, 0, 2],
};
const EPB_Y = 214;
const epikeTop: Pose = { hip: [150, 152], torso: 150, head: 14, armN: to(196, FLOOR), armF: to(192, FLOOR), legN: to(84, EPB_Y - 6), legF: to(80, EPB_Y - 6), footN: 70, footF: 70 };
const epikeLow: Pose = { ...epikeTop, hip: [154, 168], torso: 166, head: 6 };
const elevatedPike: Demo = {
  view: 'side', props: [{ t: 'bench', x1: 40, x2: 104, y: EPB_Y }], poses: [epikeTop, epikeLow],
  phases: pushReps(2, 0.3), glow: ['uarm', 'chest'], hints: { elbow: [-1, -0.3] }, tempo: [1, 0, 2],
};

// ── Push-up family ──────────────────────────────────────────────────────────
const PU_ANKLE: Pt = [78, 272];
const PU_HAND = 230;
const puPose = (th: number, ankle: Pt = PU_ANKLE, hand = PU_HAND): Pose => ({
  ...straight(ankle, th), armN: to(hand + 2, FLOOR), armF: to(hand - 2, FLOOR),
  legN: to(...ankle), legF: to(ankle[0] - 3, ankle[1]), footN: 62, footF: 62,
});
const pushHints: Hints = { elbow: [-1, -0.7] };
const pushup: Demo = {
  view: 'side', props: [], poses: [puPose(25.3), puPose(5)], phases: pushReps(2, 0.3),
  glow: ['chest', 'uarm', 'core'], hints: pushHints, tempo: [1, 0, 2],
};

const KNEE: Pt = [122, 276];
const kneePose = (th: number): Pose => ({
  ...straight(KNEE, th, 48), armN: to(PU_HAND - 12, FLOOR), armF: to(PU_HAND - 16, FLOOR),
  legN: to(84, 252), legF: to(80, 254), footN: 20, footF: 20,
});
const kneePushup: Demo = {
  ...pushup, poses: [kneePose(40), kneePose(10)], hints: { ...pushHints, knee: [0, 1] },
};

const INC_Y = 214, INC_HAND = 232;
const incPose = (th: number): Pose => ({
  ...straight([60, 274], th), armN: to(INC_HAND + 2, INC_Y), armF: to(INC_HAND - 2, INC_Y),
  legN: to(60, 274), legF: to(57, 274), footN: 55, footF: 55,
});
const inclinePushup: Demo = {
  ...pushup, props: [{ t: 'bench', x1: 206, x2: 278, y: INC_Y + 5 }], poses: [incPose(45.5), incPose(28)],
};

const DEC_ANKLE: Pt = [74, 222];
const declinePushup: Demo = {
  ...pushup, props: [{ t: 'bench', x1: 34, x2: 96, y: 228 }],
  poses: [puPose(-7.3, DEC_ANKLE, 240), puPose(-12.8, DEC_ANKLE, 240)],
  hints: { elbow: [-1, -0.5] },
};

const ppAnkle: Pt = [44, 272];
const pseudoPlanche: Demo = {
  ...pushup,
  poses: [{ ...puPose(23.5, ppAnkle, 172), head: 6 }, { ...puPose(5.8, ppAnkle, 172), head: 6 }],
  hints: { elbow: [-1, -0.2] },
};

const plankBase: Pose = {
  ...straight([80, 268], 12), armN: fk(0, 90), armF: fk(-2, 88), legN: to(80, 268), legF: to(77, 268), footN: 64, footF: 64,
};
const plank: Demo = {
  view: 'side', props: [], poses: [plankBase, { ...plankBase, ...straight([80, 268], 13) }],
  phases: holdBreath, glow: ['core', 'chest'], tempo: null,
};

// Front views of push-ups, seen from the head: the torso and legs are foreshortened.
const frontPush = (hw: number, shY: number, shX = 150, tilt = 0): Pose => ({
  hip: [shX - Math.sin(rad(tilt)) * 26, shY + 26], torso: tilt, tl: 0.36, ll: 0.3, head: 180,
  armN: to(150 + hw, FLOOR), armF: to(150 - hw, FLOOR),
  legN: fk(178, 180), legF: fk(182, 180),
});
const widePushup: Demo = {
  view: 'front', props: [], poses: [frontPush(58, FLOOR - 76), frontPush(58, FLOOR - 26)],
  phases: pushReps(2, 0.3), glow: ['chest', 'uarm'], hints: { elbow: [1, -0.4] }, tempo: [1, 0, 2],
};
const diamondPushup: Demo = {
  ...widePushup, poses: [frontPush(6, FLOOR - 78), frontPush(6, FLOOR - 30)], hints: { elbow: [1, -0.1] },
  glow: ['uarm', 'chest'],
};
const archerPushup: Demo = {
  ...widePushup,
  poses: [frontPush(64, FLOOR - 74), frontPush(64, FLOOR - 30, 186), frontPush(64, FLOOR - 30, 114)],
  phases: [
    { cue: 'lower', to: 1, s: 2, on: true },
    { cue: 'push', to: 0, s: 1, on: true },
    { cue: 'lower', to: 2, s: 2, on: true },
    { cue: 'push', to: 0, s: 1, on: true, rep: true },
  ],
};

// ── Legs ────────────────────────────────────────────────────────────────────
const STAND_HIP: Pt = [150, FLOOR - 94];
const standArms = { armN: fk(6, 4), armF: fk(2, 0) };
const reachArms = { armN: fk(82, 86), armF: fk(80, 84) };
const feet = { legN: to(153, FLOOR), legF: to(149, FLOOR) };
const STAND: Pose = { hip: STAND_HIP, torso: 0, ...standArms, ...feet };
const SQUAT_LOW: Pose = { hip: [108, 238], torso: 38, head: -18, ...reachArms, ...feet };

const bodyweightSquat: Demo = {
  view: 'side', props: [], poses: [STAND, SQUAT_LOW], phases: squatReps(2), glow: ['thigh', 'core'], tempo: [1, 0, 2],
};
const boxSquat: Demo = {
  ...bodyweightSquat, props: [{ t: 'bench', x1: 58, x2: 112, y: 236 }],
  poses: [STAND, { ...SQUAT_LOW, hip: [106, 230], torso: 34 }],
};
const jumpSquat: Demo = {
  ...bodyweightSquat,
  poses: [STAND, { ...SQUAT_LOW, ...standArms, armN: fk(-30, -20), armF: fk(-34, -24), hip: [118, 232], torso: 32 },
    { ...STAND, hip: [150, FLOOR - 94 - 34], legN: to(153, FLOOR - 26), legF: to(148, FLOOR - 24), footN: 60, footF: 60, armN: fk(160, 170), armF: fk(156, 166) }],
  phases: [
    { cue: 'squat', to: 1, s: 1, on: true },
    { cue: 'jump', to: 2, s: 0.35, on: true },
    { cue: 'land', to: 0, s: 0.45, on: true },
    { cue: 'breathe', to: 0, s: 0.5, rep: true },
  ],
  glow: ['thigh', 'shin'],
};

const wallSitPose: Pose = { hip: [104, 232], torso: -2, armN: to(140, 228), armF: to(136, 230), legN: to(153, FLOOR), legF: to(149, FLOOR) };
const wallSit: Demo = {
  view: 'side', props: [{ t: 'wall', x: 90 }], poses: [wallSitPose, { ...wallSitPose, hip: [104, 233] }],
  phases: holdBreath, glow: ['thigh'], hints: { knee: [1, -1] }, tempo: null,
};

const bssTop: Pose = { hip: [150, 194], torso: 6, ...standArms, legN: to(190, FLOOR), legF: to(76, 212), footF: 180 };
const bssLow: Pose = { ...bssTop, hip: [138, 236], torso: 14 };
const bulgarian: Demo = {
  view: 'side', props: [{ t: 'bench', x1: 30, x2: 92, y: 222 }], poses: [bssTop, bssLow],
  phases: squatReps(2), glow: ['thigh', 'core'], hints: { kneeF: [0, 1] }, tempo: [1, 0, 2],
};

const lungeMid: Pose = { ...STAND, hip: [158, 190], legF: to(118, 258), footF: 40 };
const lungeLow: Pose = { hip: [140, 234], torso: 6, armN: fk(4, 2), armF: fk(0, -2), legN: to(170, FLOOR), legF: to(80, 274), footF: 50 };
const reverseLunge: Demo = {
  view: 'side', props: [], poses: [{ ...STAND, hip: [162, FLOOR - 94], legN: to(166, FLOOR), legF: to(160, FLOOR) }, lungeMid, lungeLow],
  phases: [
    { cue: 'stepBack', to: 1, s: 0.6 },
    { cue: 'squat', to: 2, s: 1.2, on: true },
    { cue: 'stand', to: 1, s: 1, on: true },
    { cue: 'stepIn', to: 0, s: 0.6, rep: true },
  ],
  glow: ['thigh'], hints: { kneeF: [0.2, 1] }, tempo: [1, 0, 2],
};

const cossackStand: Pose = { hip: [150, 200], torso: 0, armN: to(156, 160), armF: to(144, 160), legN: to(205, FLOOR), legF: to(95, FLOOR) };
const cossackSide = (dir: 1 | -1): Pose => ({
  hip: [150 + dir * 34, 246], torso: dir * 12, armN: to(150 + dir * 40 + 6, 208), armF: to(150 + dir * 40 - 6, 208),
  legN: to(205, FLOOR), legF: to(95, FLOOR),
});
const cossack: Demo = {
  view: 'front', props: [], poses: [cossackStand, cossackSide(1), cossackSide(-1)],
  phases: [
    { cue: 'shift', to: 1, s: 1.8, on: true },
    { cue: 'stand', to: 0, s: 1, on: true },
    { cue: 'shift', to: 2, s: 1.8, on: true },
    { cue: 'stand', to: 0, s: 1, on: true, rep: true },
  ],
  glow: ['thigh'], hints: { knee: [1, -0.4], elbow: [1, 1] }, tempo: [1, 0, 2],
};

const shrimpTop: Pose = { hip: STAND_HIP, torso: 4, armN: fk(40, 60), armF: to(124, 232), legN: to(153, FLOOR), legF: to(124, 232), footF: 200 };
const shrimpLow: Pose = { hip: [124, 246], torso: 42, head: -16, armN: fk(80, 90), armF: to(84, 268), legN: to(153, FLOOR), legF: to(84, 268), footF: 200 };
const shrimpSquat: Demo = {
  view: 'side', props: [], poses: [shrimpTop, shrimpLow], phases: squatReps(2),
  glow: ['thigh', 'core'], hints: { kneeF: [0.2, 1], elbowF: [-1, 0] }, tempo: [1, 0, 2],
};

const pistolTop: Pose = { hip: STAND_HIP, torso: 4, ...reachArms, legN: to(153, FLOOR), legF: fk(60, 66) };
const pistolLow: Pose = { hip: [112, 226], torso: 30, head: -12, ...reachArms, legN: to(153, FLOOR), legF: fk(84, 86) };
const boxPistol: Demo = {
  view: 'side', props: [{ t: 'bench', x1: 56, x2: 112, y: 232 }], poses: [pistolTop, pistolLow],
  phases: squatReps(2), glow: ['thigh', 'core'], tempo: [1, 0, 2],
};

const bridgeDown: Pose = { hip: [148, 268], torso: -93, armN: fk(87, 90), armF: fk(85, 90), legN: to(196, FLOOR), legF: fk(96, 96), footN: 0 };
const bridgeUp: Pose = { ...bridgeDown, hip: [150, 236], torso: -112, legF: fk(112, 112) };
const gluteBridge: Demo = {
  view: 'side', props: [], poses: [bridgeDown, bridgeUp],
  phases: [
    { cue: 'lift', to: 1, s: 1, on: true },
    { cue: 'squeeze', to: 1, s: 1, on: true },
    { cue: 'lower', to: 0, s: 2, on: true },
    { cue: 'breathe', to: 0, s: 0.6, rep: true },
  ],
  glow: ['core', 'thigh'], hints: { knee: [0.3, -1] }, tempo: [1, 1, 2],
};

const calfDown: Pose = { hip: [150, FLOOR - 94], torso: 0, armN: to(214, 150), armF: fk(2, 0), legN: to(153, FLOOR), legF: to(128, 250), footF: 60 };
const calfUp: Pose = { ...calfDown, hip: [150, FLOOR - 94 - 14], legN: to(153, FLOOR - 14), legF: to(128, 236), footN: 62 };
const calfRaise: Demo = {
  view: 'side', props: [{ t: 'wall', x: 222 }], poses: [calfDown, calfUp],
  phases: [
    { cue: 'raise', to: 1, s: 1, on: true },
    { cue: 'hold', to: 1, s: 1, on: true },
    { cue: 'lower', to: 0, s: 2, on: true },
    { cue: 'breathe', to: 0, s: 0.5, rep: true },
  ],
  glow: ['shin'], hints: { kneeF: [0, 1], elbow: [-1, 1] }, tempo: [1, 1, 2],
};


const liftReps = (up = 1, down = 2, top: Cue = 'squeeze'): Phase[] => [
  { cue: 'lift', to: 1, s: up, on: true },
  { cue: top, to: 1, s: 0.6, on: true },
  { cue: 'lower', to: 0, s: down, on: true },
  { cue: 'breathe', to: 0, s: 0.6, rep: true },
];

// ── Conditioning and core ───────────────────────────────────────────────────
// Burpee: squat, hands down, jump back to a plank, back in, jump up.
const burpeeCrouch: Pose = { hip: [124, 238], torso: 64, head: -10, armN: to(196, FLOOR), armF: to(192, FLOOR), legN: to(153, FLOOR), legF: to(149, FLOOR) };
const burpeePlank: Pose = { ...puPose(25.3, [96, 272], 196 + 0), armN: to(198, FLOOR), armF: to(194, FLOOR) };
const burpeeJump: Pose = { ...STAND, hip: [150, FLOOR - 94 - 30], legN: to(153, FLOOR - 24), legF: to(148, FLOOR - 22), footN: 60, footF: 60, armN: fk(168, 176), armF: fk(164, 172) };
const burpee: Demo = {
  view: 'side', props: [], poses: [STAND, burpeeCrouch, burpeePlank, burpeeJump],
  phases: [
    { cue: 'squat', to: 1, s: 0.5, on: true },
    { cue: 'stepBack', to: 2, s: 0.4, on: true },
    { cue: 'stepIn', to: 1, s: 0.4, on: true },
    { cue: 'jump', to: 3, s: 0.4, on: true },
    { cue: 'land', to: 0, s: 0.4, on: true, rep: true },
  ],
  glow: ['thigh', 'chest', 'core'], hints: { knee: [1, -0.2] }, tempo: [1, 0, 1],
};

// Mountain climber: plank, knees drive to the chest in turn.
const climbBase = puPose(28, [80, 272], 214);
const climbA: Pose = { ...climbBase, legF: to(158, 262), footF: 70 };
const climbB: Pose = { ...climbBase, legN: to(158, 262), footN: 70, legF: to(77, 272) };
const mountainClimber: Demo = {
  view: 'side', props: [], poses: [climbA, climbB],
  phases: [
    { cue: 'tuck', to: 1, s: 0.35, on: true },
    { cue: 'tuck', to: 0, s: 0.35, on: true, rep: true },
  ],
  glow: ['core', 'thigh'], hints: { ...pushHints, knee: [0, 1] }, tempo: null,
};

// Jumping jack and skater jump, from the front.
const jackIn: Pose = { hip: [150, FLOOR - 94], torso: 0, armN: to(174, 196), armF: to(126, 196), legN: to(158, FLOOR), legF: to(142, FLOOR) };
const jackOut: Pose = { ...jackIn, hip: [150, FLOOR - 98], armN: to(196, 44), armF: to(104, 44), legN: to(196, FLOOR), legF: to(104, FLOOR) };
const jumpingJack: Demo = {
  view: 'front', props: [], poses: [jackIn, jackOut],
  phases: [
    { cue: 'jump', to: 1, s: 0.35, on: true },
    { cue: 'land', to: 0, s: 0.35, on: true, rep: true },
  ],
  glow: ['shin', 'uarm'], hints: { elbow: [1, 1] }, tempo: [0, 0, 0],
};
const skate = (dir: 1 | -1): Pose => {
  const hx = 150 + dir * 44;
  return {
    hip: [hx, 212], torso: dir * 12,
    armN: to(hx + 40, dir > 0 ? 214 : 168), armF: to(hx - 40, dir > 0 ? 168 : 214),
    legN: dir > 0 ? to(hx + 6, FLOOR) : to(hx + 26, 266), legF: dir > 0 ? to(hx - 26, 266) : to(hx - 6, FLOOR),
  };
};
const skaterJump: Demo = {
  view: 'front', props: [], poses: [skate(1), skate(-1)],
  phases: [
    { cue: 'jump', to: 1, s: 0.5, on: true },
    { cue: 'jump', to: 0, s: 0.5, on: true, rep: true },
  ],
  glow: ['thigh'], hints: { knee: [1, -0.4], elbow: [1, 1] }, tempo: [0, 0, 0],
};

// High knees: run in place, knees to hip height.
const kneeA: Pose = { ...STAND, hip: [150, FLOOR - 98], legN: to(153, FLOOR), legF: fk(92, 4), footF: 40, armN: fk(-30, 60), armF: fk(40, 120) };
const kneeB: Pose = { ...STAND, hip: [150, FLOOR - 98], legF: to(149, FLOOR), legN: fk(92, 4), footN: 40, armF: fk(-30, 60), armN: fk(40, 120) };
const highKnees: Demo = {
  view: 'side', props: [], poses: [kneeA, kneeB],
  phases: [
    { cue: 'lift', to: 1, s: 0.3, on: true },
    { cue: 'lift', to: 0, s: 0.3, on: true, rep: true },
  ],
  glow: ['thigh', 'core'], tempo: null,
};

// Step-up: one foot on the bench, stand up on it.
const STEP_Y = 228;
const stepDown: Pose = { ...STAND, hip: [138, FLOOR - 92], legN: to(176, STEP_Y - 5), legF: to(132, FLOOR) };
const stepUp: Pose = { ...STAND, hip: [172, STEP_Y - 5 - 94], legN: to(176, STEP_Y - 5), legF: fk(14, 40), footF: 50 };
const stepUpDemo: Demo = {
  view: 'side', props: [{ t: 'bench', x1: 160, x2: 240, y: STEP_Y }], poses: [stepDown, stepUp],
  phases: [
    { cue: 'lift', to: 1, s: 1, on: true },
    { cue: 'hold', to: 1, s: 0.4, on: true },
    { cue: 'lower', to: 0, s: 1.4, on: true },
    { cue: 'breathe', to: 0, s: 0.5, rep: true },
  ],
  glow: ['thigh'], hints: { knee: [1, -0.3] }, tempo: [1, 0, 2],
};

// On the back: hollow hold, dead bug, bicycle crunch, lying leg raise (head to the left).
const BACK_HIP: Pt = [172, 270];
const onBack = (torso: number, armN: Pose['armN'], armF: Pose['armF'], legN: Pose['legN'], legF: Pose['legF']): Pose => ({ hip: BACK_HIP, torso, head: 0, armN, armF, legN, legF });
const hollow = onBack(-76, fk(-104, -106), fk(-102, -104), fk(104, 104), fk(102, 102));
const hollowHold: Demo = {
  view: 'side', props: [], poses: [hollow, { ...hollow, torso: -78, legN: fk(102, 102), legF: fk(100, 100) }],
  phases: holdBreath, glow: ['core'], tempo: null,
};
const bugA = onBack(-90, fk(180, 180), fk(260, 260), fk(100, 100), fk(180, 90));
const bugB = onBack(-90, fk(260, 260), fk(180, 180), fk(180, 90), fk(100, 100));
const deadBug: Demo = {
  view: 'side', props: [], poses: [onBack(-90, fk(180, 180), fk(178, 178), fk(180, 90), fk(178, 88)), bugA, bugB],
  phases: [
    { cue: 'lower', to: 1, s: 1.6, on: true },
    { cue: 'lift', to: 0, s: 1, on: true },
    { cue: 'lower', to: 2, s: 1.6, on: true },
    { cue: 'lift', to: 0, s: 1, on: true, rep: true },
  ],
  glow: ['core'], tempo: [1, 0, 2],
};
const bikeArms = { armN: to(92, 226), armF: to(90, 228) };
const bikeA: Pose = onBack(-66, bikeArms.armN, bikeArms.armF, fk(200, 100), fk(102, 102));
const bikeB: Pose = { ...bikeA, torso: -70, legN: fk(102, 102), legF: fk(200, 100) };
const bicycleCrunch: Demo = {
  view: 'side', props: [], poses: [bikeA, bikeB],
  phases: [
    { cue: 'squeeze', to: 1, s: 0.9, on: true },
    { cue: 'squeeze', to: 0, s: 0.9, on: true, rep: true },
  ],
  glow: ['core'], hints: { elbow: [1, -1] }, tempo: [1, 0, 1],
};
const legsDown = onBack(-90, fk(90, 90), fk(88, 88), fk(92, 92), fk(90, 90));
const lyingLegRaise: Demo = {
  view: 'side', props: [], poses: [{ ...legsDown, legN: fk(98, 98), legF: fk(96, 96) }, { ...legsDown, legN: fk(176, 176), legF: fk(174, 174) }],
  phases: liftReps(1, 2, 'hold'), glow: ['core', 'thigh'], tempo: [1, 0, 2],
};

// Side plank: on one forearm, body in a straight line, seen from the front.
const spAnkle: Pt = [70, 276];
const spBody = straight(spAnkle, 20);
const spSh = along(spBody.hip, 90 - spBody.torso, 72);
const sidePlankPose: Pose = { ...spBody, armN: to(spSh[0] + 6, FLOOR - 2), armF: fk(-170, -170), legN: to(...spAnkle), legF: to(spAnkle[0] - 4, spAnkle[1] - 6) };
const sidePlank: Demo = {
  view: 'side', props: [], poses: [sidePlankPose, { ...sidePlankPose, hip: [sidePlankPose.hip[0], sidePlankPose.hip[1] - 3] }],
  phases: holdBreath, glow: ['core'], hints: { elbow: [1, 0.4] }, tempo: null,
};

// ── Weights ─────────────────────────────────────────────────────────────────
// Every loaded exercise has its own figure with the weight in its hands.
const DB: Held = { kind: 'db' };
const DB1: Held = { kind: 'db', hands: 'near' };
const BB: Held = { kind: 'bb', hands: 'near' };
const KB: Held = { kind: 'kb', hands: 'near' };
const pressReps: Phase[] = [
  { cue: 'push', to: 1, s: 1, on: true },
  { cue: 'hold', to: 1, s: 0.4, on: true },
  { cue: 'lower', to: 0, s: 2, on: true },
  { cue: 'breathe', to: 0, s: 0.6, rep: true },
];
const SH: Pt = [150, FLOOR - 94 - 72];   // standing shoulder

// Curls: upper arm still, forearm up.
const curlDown: Pose = { ...STAND, armN: fk(4, 4), armF: fk(0, 0) };
const curlUp: Pose = { ...STAND, armN: fk(8, 150), armF: fk(4, 146) };
const dumbbellCurl: Demo = { view: 'side', props: [], poses: [curlDown, curlUp], phases: liftReps(1, 2), glow: ['farm', 'uarm'], held: DB, tempo: [1, 1, 2] };

// Overhead press: hands from the shoulders to straight up.
const pressDown: Pose = { ...STAND, armN: to(SH[0] + 8, SH[1] - 4), armF: to(SH[0] + 4, SH[1] - 2) };
const pressUp: Pose = { ...STAND, armN: to(SH[0] + 3, SH[1] - 78), armF: to(SH[0] - 1, SH[1] - 78) };
const shoulderPress: Demo = {
  view: 'side', props: [], poses: [pressDown, pressUp], phases: pressReps, glow: ['uarm', 'chest'],
  hints: { elbow: [0.2, 1] }, held: DB, tempo: [1, 0, 2],
};
const overheadPress: Demo = { ...shoulderPress, held: BB };

// Triceps extension: elbows up, forearms drop behind the head.
const triUp: Pose = { ...STAND, armN: fk(176, 178), armF: fk(172, 174) };
const triDown: Pose = { ...STAND, armN: fk(168, -14), armF: fk(164, -18) };
const tricepsExtension: Demo = {
  view: 'side', props: [], poses: [triUp, triDown], phases: pushReps(2, 0.3).map((p) => p.cue === 'push' ? { ...p, cue: 'lift' as Cue } : p),
  glow: ['uarm'], held: DB1, tempo: [1, 0, 2],
};

// Lateral raise and reverse fly, seen from the front.
const frontStand = (shY = 0, tl = 1): Pose => ({ hip: [150, FLOOR - 94], torso: 0, tl, armN: to(176, 196 + shY), armF: to(124, 196 + shY), legN: to(162, FLOOR), legF: to(138, FLOOR) });
const lateralRaise: Demo = {
  view: 'front', props: [],
  // Angles, not hand targets: the arm keeps its length (only a slight bend) all the way up.
  poses: [{ ...frontStand(), armN: fk(10, 14), armF: fk(-10, -14) }, { ...frontStand(), armN: fk(84, 94), armF: fk(-84, -94) }],
  phases: liftReps(1, 2, 'hold'), glow: ['uarm'], held: DB, tempo: [1, 1, 2],
};
const flyBent: Pose = { ...frontStand(28, 0.5), hip: [150, FLOOR - 98], legN: to(166, FLOOR), legF: to(134, FLOOR), armN: to(160, 236), armF: to(140, 236) };
const reverseFly: Demo = {
  view: 'front', props: [],
  poses: [{ ...flyBent, armN: fk(6, 10), armF: fk(-6, -10) }, { ...flyBent, armN: fk(80, 90), armF: fk(-80, -90) }],
  phases: liftReps(1, 2), glow: ['uarm', 'chest'], hints: { knee: [1, -0.3] }, held: DB, tempo: [1, 1, 2],
};

// Rows: hinged over, the hand comes up to the hip.
const rowHip: Pt = [104, 184];
const rowShoulder = along(rowHip, 90 - 72, 72);
const oneArmRowDown: Pose = {
  hip: rowHip, torso: 72, head: -10, armN: to(rowShoulder[0] + 4, rowShoulder[1] + 78), armF: to(206, 222),
  legN: to(120, FLOOR), legF: to(72, FLOOR),
};
const oneArmRowUp: Pose = { ...oneArmRowDown, armN: to(rowShoulder[0] - 44, rowShoulder[1] + 34) };
const dumbbellRow: Demo = {
  view: 'side', props: [{ t: 'bench', x1: 186, x2: 262, y: 222 }], poses: [oneArmRowDown, oneArmRowUp],
  phases: [
    { cue: 'pull', to: 1, s: 1, on: true },
    { cue: 'squeeze', to: 1, s: 0.6, on: true },
    { cue: 'lower', to: 0, s: 2, on: true },
    { cue: 'breathe', to: 0, s: 0.6, rep: true },
  ],
  glow: ['uarm', 'chest'], hints: { elbow: [-1, -0.6], knee: [1, 0] }, held: DB1, tempo: [1, 1, 2],
};
const bbRowHip: Pt = [112, 190];
const bbRowSh = along(bbRowHip, 90 - 62, 72);
const bbRowDown: Pose = { hip: bbRowHip, torso: 62, head: -12, armN: to(bbRowSh[0] + 4, bbRowSh[1] + 78), armF: to(bbRowSh[0], bbRowSh[1] + 78), legN: to(150, FLOOR), legF: to(146, FLOOR) };
const barbellRow: Demo = {
  ...dumbbellRow, props: [], poses: [bbRowDown, { ...bbRowDown, armN: to(bbRowSh[0] - 22, bbRowSh[1] + 34), armF: to(bbRowSh[0] - 26, bbRowSh[1] + 34) }],
  held: BB, hints: { elbow: [-1, -0.6] },
};

// Hinges: Romanian deadlift, deadlift, kettlebell swing.
const rdlTop: Pose = { ...STAND, armN: to(156, SH[1] + 78), armF: to(152, SH[1] + 78) };
const rdlHip: Pt = [124, 186];
const rdlSh = along(rdlHip, 90 - 76, 72);
const rdlLow: Pose = { hip: rdlHip, torso: 76, head: -14, armN: to(rdlSh[0] + 2, rdlSh[1] + 78), armF: to(rdlSh[0] - 2, rdlSh[1] + 78), legN: to(153, FLOOR), legF: to(149, FLOOR) };
const dumbbellRdl: Demo = {
  view: 'side', props: [], poses: [rdlTop, rdlLow],
  phases: [
    { cue: 'lower', to: 1, s: 2, on: true },
    { cue: 'hold', to: 1, s: 0.3, on: true },
    { cue: 'stand', to: 0, s: 1, on: true },
    { cue: 'squeeze', to: 0, s: 0.6, rep: true },
  ],
  glow: ['thigh', 'core'], hints: { knee: [1, 0] }, held: DB, tempo: [2, 0, 1],
};
const romanianDeadlift: Demo = { ...dumbbellRdl, held: BB };
const dlHip: Pt = [114, 214];
const dlSh = along(dlHip, 90 - 56, 72);
const dlLow: Pose = { hip: dlHip, torso: 56, head: -16, armN: to(dlSh[0] + 2, dlSh[1] + 78), armF: to(dlSh[0] - 2, dlSh[1] + 78), legN: to(153, FLOOR), legF: to(149, FLOOR) };
const deadlift: Demo = {
  view: 'side', props: [], poses: [dlLow, rdlTop],
  phases: [
    { cue: 'lift', to: 1, s: 1.2, on: true },
    { cue: 'squeeze', to: 1, s: 0.6, on: true },
    { cue: 'lower', to: 0, s: 1.6, on: true },
    { cue: 'breathe', to: 0, s: 0.8, rep: true },
  ],
  glow: ['thigh', 'core'], hints: { knee: [1, 0] }, held: BB, tempo: [1, 1, 2],
};
const swingHip: Pt = [120, 192];
const swingSh = along(swingHip, 90 - 62, 72);
const swingLow: Pose = { hip: swingHip, torso: 62, head: -14, armN: to(swingSh[0] - 34, swingSh[1] + 70), armF: to(swingSh[0] - 38, swingSh[1] + 70), legN: to(160, FLOOR), legF: to(156, FLOOR) };
const swingTop: Pose = { ...STAND, armN: fk(88, 92), armF: fk(84, 88) };
const kettlebellSwing: Demo = {
  view: 'side', props: [], poses: [swingLow, swingTop],
  phases: [
    { cue: 'squeeze', to: 1, s: 0.6, on: true },
    { cue: 'hold', to: 1, s: 0.2, on: true },
    { cue: 'lower', to: 0, s: 0.7, on: true, rep: true },
  ],
  glow: ['thigh', 'core'], hints: { knee: [1, 0], elbow: [-1, 1] }, held: KB, tempo: [1, 0, 1],
};

// Squat family with weights.
const gobletHands = (sh: Pt) => ({ armN: to(sh[0] + 18, sh[1] + 20), armF: to(sh[0] + 14, sh[1] + 22) });
const lowSh = along(SQUAT_LOW.hip, 90 - 38, 72);
const gobletSquat: Demo = {
  ...bodyweightSquat, poses: [{ ...STAND, ...gobletHands(SH) }, { ...SQUAT_LOW, ...gobletHands(lowSh) }],
  hints: { elbow: [0.1, 1] }, held: DB1,
};
const dbBulgarian: Demo = { ...bulgarian, held: DB };
const dbLunge: Demo = { ...reverseLunge, held: DB };

// Lying presses: on a bench (or the floor), hands from the chest to straight up.
const BENCH_Y = 214;
const lyingHip = (y: number, torso = -90): Pose['hip'] => [118 - Math.sin(rad(torso)) * 72, y];
const lying = (y: number, feetX: number, torso = -90): Pose => {
  const hip = lyingHip(y, torso);
  const sh = along(hip, 90 - torso, 72);
  return { hip, torso, head: 0, armN: to(sh[0] + 4, sh[1] - 76), armF: to(sh[0], sh[1] - 76), legN: to(feetX, FLOOR), legF: to(feetX - 4, FLOOR) };
};
const benchTop = lying(BENCH_Y - 8, 236);
const benchSh = along(benchTop.hip, 180, 72);
const benchLow: Pose = { ...benchTop, armN: to(benchSh[0] + 26, benchSh[1] - 30), armF: to(benchSh[0] + 22, benchSh[1] - 30) };
const BENCH_PROP: Prop = { t: 'bench', x1: 84, x2: 226, y: BENCH_Y };
const benchHints: Hints = { elbow: [0.3, 1], knee: [0.2, -1] };
const dumbbellBench: Demo = { view: 'side', props: [BENCH_PROP], poses: [benchLow, benchTop], phases: pressReps, glow: ['chest', 'uarm'], hints: benchHints, held: DB, tempo: [1, 0, 2] };
const barbellBench: Demo = { ...dumbbellBench, held: BB };
const closeGripBench: Demo = { ...barbellBench, glow: ['uarm', 'chest'] };
const flyLow: Pose = { ...benchTop, armN: to(benchSh[0] + 30, benchSh[1] + 4), armF: to(benchSh[0] + 26, benchSh[1] + 6) };
const dumbbellFly: Demo = { ...dumbbellBench, poses: [flyLow, benchTop], hints: { ...benchHints, elbow: [0.4, -1] }, phases: liftReps(1.2, 2) };
const pulloverLow: Pose = { ...benchTop, armN: to(benchSh[0] - 76, benchSh[1] + 10), armF: to(benchSh[0] - 76, benchSh[1] + 12) };
const dumbbellPullover: Demo = {
  ...dumbbellBench, poses: [pulloverLow, benchTop], phases: liftReps(1.2, 2), glow: ['uarm', 'chest'],
  hints: { ...benchHints, elbow: [-0.3, -1] }, held: DB1,
};
// Incline: the back rests up a slope; the bench is drawn as a seat with a backrest.
const inclineTorso = -58;
const inclineHip: Pt = [176, 206];
const inclineSh = along(inclineHip, 90 - inclineTorso, 72);
const inclineTop: Pose = { hip: inclineHip, torso: inclineTorso, armN: to(inclineSh[0] + 4, inclineSh[1] - 76), armF: to(inclineSh[0], inclineSh[1] - 76), legN: to(222, FLOOR), legF: to(218, FLOOR) };
const inclineLow: Pose = { ...inclineTop, armN: to(inclineSh[0] + 22, inclineSh[1] - 14), armF: to(inclineSh[0] + 18, inclineSh[1] - 14) };
const inclinePress: Demo = {
  ...dumbbellBench, props: [{ t: 'bench', x1: 150, x2: 206, y: 214 }, { t: 'incline', x1: 104, y1: 150, x2: 160, y2: 214 }],
  poses: [inclineLow, inclineTop],
};
const floorTop = lying(FLOOR - 7, 224);
const floorSh = along(floorTop.hip, 180, 72);
const floorPress: Demo = {
  ...dumbbellBench, props: [],
  poses: [{ ...floorTop, armN: to(floorSh[0] + 40, floorSh[1] - 38), armF: to(floorSh[0] + 36, floorSh[1] - 38) }, floorTop],
  hints: { elbow: [1, 1], knee: [0.2, -1] },
};

// Hip thrust: shoulders on the bench, hips up to a straight line.
const thrustSh: Pt = [100, 206];
const thrustDown: Pose = { hip: [thrustSh[0] + Math.sin(rad(54)) * 72, thrustSh[1] + Math.cos(rad(54)) * 72], torso: -54, armN: to(150, 246), armF: to(146, 248), legN: to(208, FLOOR), legF: to(204, FLOOR) };
const thrustUp: Pose = { hip: [thrustSh[0] + 72, thrustSh[1]], torso: -90, armN: to(166, 200), armF: to(162, 202), legN: to(208, FLOOR), legF: to(204, FLOOR) };
const dbHipThrust: Demo = {
  view: 'side', props: [{ t: 'bench', x1: 40, x2: 104, y: 214 }], poses: [thrustDown, thrustUp],
  phases: liftReps(1, 2), glow: ['thigh', 'core'], hints: { knee: [0.3, -1], elbow: [0, 1] }, held: DB1, tempo: [1, 1, 2],
};
const hipThrust: Demo = { ...dbHipThrust, held: BB };

export const DEMOS: Record<string, Demo> = {
  // pull
  scap_pull: scapPull, australian_row: australianRow, negative_pullup: negativePullup, pullup,
  chinup, wide_pullup: widePullup, commando_pullup: commandoPullup, l_sit_pullup: lSitPullup,
  chest_to_bar_pullup: chestToBar, archer_pullup: archerPullup, dead_hang: deadHang,
  hanging_knee_raise: kneeRaise, hanging_leg_raise: legRaise,
  // dips and shoulders
  bench_dip: benchDip, negative_dip: negativeDip, dip, bar_support_hold: supportHold,
  straight_bar_dip: straightBarDip, ring_dip: ringDip, tuck_hold_bars: tuckHold, l_sit_bars: lSitBars,
  bar_hip_lift: barHipLift, pike_pushup: pikePushup, elevated_pike_pushup: elevatedPike,
  // push
  incline_pushup: inclinePushup, knee_pushup: kneePushup, pushup, plank, wide_pushup: widePushup,
  diamond_pushup: diamondPushup, decline_pushup: declinePushup, archer_pushup: archerPushup,
  pseudo_planche_pushup: pseudoPlanche,
  // legs
  box_squat: boxSquat, bodyweight_squat: bodyweightSquat, bulgarian_split_squat: bulgarian,
  wall_sit: wallSit, glute_bridge_single: gluteBridge, reverse_lunge: reverseLunge, cossack_squat: cossack,
  jump_squat: jumpSquat, shrimp_squat: shrimpSquat, box_pistol: boxPistol, single_leg_calf_raise: calfRaise,
  // weights
  dumbbell_curl: dumbbellCurl, hammer_curl: dumbbellCurl, dumbbell_shoulder_press: shoulderPress, overhead_press: overheadPress,
  overhead_triceps_extension: tricepsExtension, lateral_raise: lateralRaise, reverse_fly: reverseFly,
  dumbbell_row: dumbbellRow, barbell_row: barbellRow, dumbbell_rdl: dumbbellRdl, romanian_deadlift: romanianDeadlift,
  deadlift, kettlebell_swing: kettlebellSwing, goblet_squat: gobletSquat, db_bulgarian_split_squat: dbBulgarian,
  walking_lunge_db: dbLunge, dumbbell_bench_press: dumbbellBench, barbell_bench_press: barbellBench,
  close_grip_bench_press: closeGripBench, dumbbell_fly: dumbbellFly, dumbbell_pullover: dumbbellPullover,
  incline_dumbbell_press: inclinePress, dumbbell_floor_press: floorPress, db_hip_thrust: dbHipThrust, hip_thrust: hipThrust,
  // conditioning and core
  burpee, mountain_climber: mountainClimber, jumping_jack: jumpingJack, skater_jump: skaterJump, high_knees: highKnees,
  step_up: stepUpDemo, hollow_hold: hollowHold, dead_bug: deadBug, bicycle_crunch: bicycleCrunch,
  lying_leg_raise: lyingLegRaise, side_plank: sidePlank,
};

/**
 * Exercises without a figure of their own yet (weights, Tabata, core) borrow
 * the closest bodyweight movement. Placeholders until they get real demos.
 */
export const ALIASES: Record<string, string> = {
  walking_lunge: 'reverse_lunge',
};

/**
 * The demo for an exercise id. An exercise added to the database later still
 * gets a sensible figure: the closest family by its primary muscle and measure.
 */
export function demoFor(id: string, fallback?: { primary?: string | null; measure?: string | null }): Demo {
  const known = DEMOS[id] ?? (ALIASES[id] ? DEMOS[ALIASES[id]] : undefined);
  if (known) return known;
  const hold = fallback?.measure?.startsWith('seconds');
  switch (fallback?.primary) {
    case 'lats': case 'upper_back': case 'biceps': case 'forearms': return hold ? deadHang : pullup;
    case 'triceps': return hold ? supportHold : dip;
    case 'front_shoulder': case 'shoulders': return pikePushup;
    case 'chest': return pushup;
    case 'abs': case 'core': case 'obliques': return hold ? plank : kneeRaise;
    case 'glutes': case 'hamstrings': return gluteBridge;
    case 'calves': return calfRaise;
    case 'quads': return hold ? wallSit : bodyweightSquat;
    default: return hold ? plank : bodyweightSquat;
  }
}

/** Seconds in one full cycle of the demo. */
export const cycleSeconds = (d: Demo) => d.phases.reduce((s, p) => s + p.s, 0);
