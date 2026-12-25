// Number 16 of Sirocco, an invented player: the skeleton, the stances that loop and
// the moves that play once. Lengths are metres. In the player's own space x is the
// player's left, y is up and z is straight ahead; the hoop is a real one, 3.05 up.

export type V = [number, number, number];

export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V): V => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const mixV = (a: V, b: V, t: number): V => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const clamp = (t: number) => Math.min(1, Math.max(0, t));
/** 0 before `from`, 1 after `to`, smooth between. */
export const span = (t: number, from: number, to: number) => {
  const k = clamp((t - from) / (to - from));
  return k * k * (3 - 2 * k);
};

export const RIM: V = [0, 3.05, -4.4];
export const BALL = 0.121;

/** Where each part should be. Hands and feet are targets for the arms and legs to reach. */
export interface Pose {
  hip: V;
  /** Which way the spine points, from the hips. */
  spine: V;
  /** Shoulders and head turned against the hips, then the head tipped up. */
  turn: V;
  handL: V;
  handR: V;
  elbowL: V;
  elbowR: V;
  footL: V;
  footR: V;
  /** How far each foot points down: left, right. The last figure is how wide the mouth is open. */
  toes: V;
}
const KEYS = ["hip", "spine", "turn", "handL", "handR", "elbowL", "elbowR", "footL", "footR", "toes"] as const;

const stand: Pose = {
  hip: [0, 0.96, 0],
  spine: [0, 1, 0.04],
  turn: [0, 0, 0],
  handL: [0.34, 0.92, 0.12],
  handR: [-0.34, 0.92, 0.12],
  elbowL: [0.6, -0.1, -1],
  elbowR: [-0.6, -0.1, -1],
  footL: [0.15, 0.09, 0.02],
  footR: [-0.15, 0.09, -0.02],
  toes: [0, 0, 0],
};
const pose = (over: Partial<Pose>): Pose => ({ ...stand, ...over });
export function blendPose(a: Pose, b: Pose, t: number): Pose {
  const out = {} as Pose;
  for (const key of KEYS) out[key] = mixV(a[key], b[key], t);
  return out;
}

export interface Root {
  at: V;
  yaw: number;
}
export const toWorld = ({ at, yaw }: Root, p: V): V => {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [at[0] + p[0] * c + p[2] * s, at[1] + p[1], at[2] - p[0] * s + p[2] * c];
};
const toLocal = ({ at, yaw }: Root, p: V): V => {
  const c = Math.cos(yaw), s = Math.sin(yaw), d = sub(p, at);
  return [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c];
};

export interface Camera {
  eye: V;
  at: V;
  /** Half the width and height that must be in view at `at`. */
  half: [number, number];
  roll?: number;
}
export interface View {
  camera: Camera;
  /** Left and right edge of the panel, each at its bottom and top, from 0 to 1. */
  edges?: [number, number, number, number];
  /** Speed lines in place of the sky. */
  burst?: number;
}
export interface Moment {
  root: Root;
  pose: Pose;
  /** In the world. */
  ball: V;
  /** Turns of the ball, and which way it rolls. */
  spin?: number;
  views: View[];
  /** Pure ink and paper, for the blow itself. */
  stark?: boolean;
  /** How hard the net was hit, 0 to 1. */
  net?: number;
  /** Leaves a streak behind the ball. */
  streak?: boolean;
}

// ── stances ──────────────────────────────────────────────────────────────────

export type Stance = "dribble" | "handles" | "spin" | "hold" | "guard" | "run" | "stretch" | "ready";

const home = (yaw: number, x = 0): Root => ({ at: [x, 0, 0], yaw });
const front: Camera = { eye: [-0.95, 0.95, 3.7], at: [-0.12, 1.12, 0], half: [0.86, 1.3] };
/** Where the ball waits when both hands are busy. */
const resting: V = [-0.75, BALL, 0.55];

/** A dribble from hand height to the floor and back; 0 and 1 are in the hand. */
const bounce = (p: number, hand: number) => mix(hand, BALL, Math.pow(1 - Math.abs(2 * p - 1), 1.35));

function dribble(t: number): Moment {
  const root = home(0.42);
  const p = (t / 0.68) % 1;
  const y = bounce(p, 0.84);
  const sway = Math.sin((t / 0.68) * Math.PI) * 0.015;
  return {
    root,
    pose: pose({
      hip: [sway, 0.86 + Math.sin(p * Math.PI * 2) * 0.008, -0.04],
      spine: [0.03, 1, 0.3],
      turn: [-0.18, -0.12, 0.06],
      handR: [-0.4, Math.max(0.86, Math.min(1.0, y + 0.15)), 0.3],
      elbowR: [-1, 0, -0.6],
      handL: [0.36, 1.12 + sway, 0.4],
      elbowL: [1, -0.4, -0.2],
      footL: [0.23, 0.09, 0.24],
      footR: [-0.24, 0.1, -0.2],
      toes: [0, 0.18, 0],
    }),
    ball: toWorld(root, [-0.42, y, 0.38]),
    spin: t * 0.9,
    views: [{ camera: front }],
  };
}

function handles(t: number): Moment {
  const root = home(0.12);
  const p = (t / 1.36) % 1;
  // Across, one pound, back across, one pound.
  const [part, k] = [Math.floor(p * 4), (p * 4) % 1];
  const from = part < 1 ? -1 : part < 3 ? 1 : -1;
  const to = part < 2 ? 1 : -1;
  const x = mix(part === 1 ? 1 : part === 3 ? -1 : from, part === 1 ? 1 : part === 3 ? -1 : to, k) * 0.44;
  const y = bounce(k, 0.6);
  const lean = x / 0.44;
  const near = (side: number) => Math.max(0, side * lean);
  return {
    root,
    pose: pose({
      hip: [lean * 0.09, 0.68, -0.12],
      spine: [lean * 0.12, 1, 0.55],
      turn: [lean * 0.4, -lean * 0.3, 0.24],
      handL: [0.42 - near(-1) * 0.05, mix(0.82, Math.max(0.6, y + 0.13), near(1)), mix(0.24, 0.32, near(1))],
      handR: [-0.42 + near(1) * 0.05, mix(0.82, Math.max(0.6, y + 0.13), near(-1)), mix(0.24, 0.32, near(-1))],
      elbowL: [1, 0.1, -0.5],
      elbowR: [-1, 0.1, -0.5],
      footL: [0.38, 0.09, 0.08],
      footR: [-0.38, 0.09, -0.04],
    }),
    ball: toWorld(root, [x, y, 0.4]),
    spin: t * 1.6,
    views: [{ camera: { eye: [-0.7, 0.55, 3.3], at: [-0.05, 0.98, 0], half: [0.88, 1.22] } }],
  };
}

function spin(t: number): Moment {
  const root = home(0.35);
  const sway = Math.sin(t * 1.7) * 0.012;
  return {
    root,
    pose: pose({
      hip: [0.03, 0.95, 0],
      spine: [0.02, 1, 0],
      turn: [0.1, -0.5, 0.2],
      handR: [-0.36 + sway, 1.5, 0.28],
      elbowR: [-0.7, -1, 0.1],
      handL: [0.25, 1.0, 0.02],
      elbowL: [1, 0.2, -0.5],
      footL: [0.2, 0.09, 0.06],
    }),
    ball: toWorld(root, [-0.36 + sway * 1.5, 1.5 + 0.17 + BALL, 0.3]),
    spin: t * 4,
    views: [{ camera: { eye: [-0.9, 1.35, 3.3], at: [-0.18, 1.24, 0], half: [0.76, 1.16] } }],
  };
}

function hold(t: number): Moment {
  const root = home(0.3);
  const breath = Math.sin(t * 1.5) * 0.006;
  return {
    root,
    pose: pose({
      hip: [-0.03, 0.955, 0],
      spine: [0, 1, 0.02 + breath],
      turn: [0.05, -0.25, 0.06],
      handL: [0.43, 0.98 + breath, 0.16],
      elbowL: [1, 0.1, -0.6],
      handR: [-0.27, 0.98, 0.04],
      elbowR: [-1, 0.2, -0.5],
      footR: [-0.21, 0.09, 0.05],
    }),
    ball: toWorld(root, [0.3, 1.03 + breath, 0.13]),
    views: [{ camera: front }],
  };
}

function guard(t: number): Moment {
  const x = Math.sin(t * 1.9) * 0.32;
  const speed = Math.cos(t * 1.9);
  const step = Math.abs(Math.sin(t * 5.7)) * Math.abs(speed);
  const root = home(0.05, x);
  return {
    root,
    pose: pose({
      hip: [0, 0.64, -0.14],
      spine: [speed * 0.08, 1, 0.42],
      turn: [0, 0, 0.18],
      handL: [0.62, 1.12 + step * 0.05, 0.3],
      handR: [-0.62, 1.2 - step * 0.05, 0.3],
      elbowL: [0.6, -1, -0.3],
      elbowR: [-0.6, -1, -0.3],
      footL: [0.42 - step * 0.06, 0.09 + (speed > 0 ? step * 0.05 : 0), 0.05],
      footR: [-0.42 + step * 0.06, 0.09 + (speed < 0 ? step * 0.05 : 0), 0.05],
    }),
    ball: [resting[0] - 0.25, resting[1], resting[2]],
    views: [{ camera: { eye: [-0.5, 0.6, 3.6], at: [-0.05, 0.98, 0], half: [1.05, 1.22] } }],
  };
}

/** One stride per turn of `p`, about the hips. */
function stride(p: number, ball: boolean): Pose {
  const leg = (q: number): { foot: V; toe: number } => {
    const a = q * Math.PI * 2;
    const lift = Math.max(0, Math.sin(a));
    return { foot: [0, 0.1 + lift * 0.42, Math.cos(a) * 0.36 - lift * 0.06], toe: Math.cos(a) < 0 ? 0.7 * -Math.cos(a) + lift * 0.4 : -0.1 };
  };
  const l = leg(p), r = leg(p + 0.5), swing = Math.cos(p * Math.PI * 2);
  return pose({
    hip: [0, 0.89 + Math.abs(Math.sin(p * Math.PI * 2)) * 0.05, 0],
    spine: [0, 1, 0.24],
    turn: [swing * 0.25, -swing * 0.2, 0.08],
    footL: [0.1, l.foot[1], l.foot[2]],
    footR: [-0.1, r.foot[1], r.foot[2]],
    toes: [l.toe, r.toe, 0],
    handL: [0.27, 1.12 - swing * 0.1, 0.12 - swing * 0.32],
    handR: ball ? [-0.32, 1.02, 0.26] : [-0.27, 1.12 + swing * 0.1, 0.12 + swing * 0.32],
    elbowL: [0.4, -0.3, -1],
    elbowR: [-0.4, -0.3, -1],
  });
}

function run(t: number): Moment {
  return {
    root: home(0.7),
    pose: stride(t * 1.7, false),
    ball: resting,
    views: [{ camera: { eye: [-0.7, 0.75, 3.8], at: [-0.05, 1.08, 0], half: [0.86, 1.28] } }],
  };
}

function stretch(t: number): Moment {
  const deep = Math.sin(t * 0.9) * 0.02;
  return {
    root: home(1.0),
    pose: pose({
      hip: [0, 0.52 + deep, -0.02],
      spine: [0.08, 1, -0.06],
      turn: [0, -0.3, 0.16],
      handL: [0.2, 1.68, -0.02],
      handR: [-0.1, 1.7, 0],
      elbowL: [1, 0, 0],
      elbowR: [-1, 0, 0],
      footL: [0.12, 0.09, 0.52],
      footR: [-0.12, 0.13, -0.68],
      toes: [0, 0.8, 0],
    }),
    ball: [0.75, BALL, 0.7],
    views: [{ camera: { eye: [-0.4, 0.8, 3.6], at: [0, 0.98, 0], half: [0.98, 1.22] } }],
  };
}

/** Arm up beside the rim, waiting to jump. */
function ready(t: number): Moment {
  const sway = Math.sin(t * 2.1) * 0.02;
  return {
    root: home(0.4),
    pose: pose({
      hip: [0, 0.88 + sway, -0.05],
      spine: [0, 1, 0.22],
      turn: [0, -0.15, 0.3],
      handL: [0.34, 0.95 + sway, -0.12],
      handR: [-0.34, 0.95 - sway, -0.12],
      footL: [0.17, 0.09, 0.04],
      footR: [-0.17, 0.09, 0],
    }),
    ball: resting,
    views: [{ camera: { eye: [-1.0, 0.7, 3.8], at: [-0.18, 1.22, 0], half: [0.88, 1.4] } }],
  };
}

export const stances: Record<Stance, (t: number) => Moment> = { dribble, handles, spin, hold, guard, run, stretch, ready };

// ── moves ────────────────────────────────────────────────────────────────────

export type Move = "dunk" | "shot" | "jump" | "pump";
export type Beat = "slam" | "swish" | "peak" | "pump";

interface Script {
  seconds: number;
  beat: { at: number; name: Beat };
  play: (t: number) => Moment;
}
type Key = [at: number, pose: Pose];
function along(keys: Key[], t: number): Pose {
  const i = keys.findIndex(([at]) => at > t);
  if (i === 0) return keys[0][1];
  if (i < 0) return keys[keys.length - 1][1];
  return blendPose(keys[i - 1][1], keys[i][1], span(t, keys[i - 1][0], keys[i][0]));
}

const crouch = pose({
  hip: [0, 0.7, -0.08], spine: [0, 1, 0.45], turn: [0, 0, 0.15],
  handL: [0.18, 0.86, 0.34], handR: [-0.18, 0.86, 0.34],
  footL: [0.16, 0.09, 0.28], footR: [-0.16, 0.12, -0.24], toes: [0, 0.5, 0],
});
const cocked = pose({
  hip: [0, 0.98, 0], spine: [0.03, 1, -0.1], turn: [-0.45, 0.25, 0.24],
  handL: [0.5, 1.58, 0.3], elbowL: [0.6, -1, 0], handR: [-0.32, 1.98, -0.12], elbowR: [-1, 0.2, 0.2],
  footL: [0.13, 0.16, -0.42], footR: [-0.14, 0.62, 0.12], toes: [1.1, 0.7, 1],
});
const roar = pose({
  hip: [0, 0.86, 0], spine: [0, 1, 0.12], turn: [0.1, -0.05, 0.22],
  handL: [0.44, 1.2, 0.3], elbowL: [1, -0.6, -0.1], handR: [-0.36, 1.52, 0.3], elbowR: [-1, -0.8, 0],
  footL: [0.27, 0.09, 0.12], footR: [-0.27, 0.09, -0.1], toes: [0, 0, 1],
});

/** A bounce that dies away, for a ball that has gone through the net. */
function dropped(t: number, from: number): number {
  const g = 9.8, h = from - BALL, first = Math.sqrt((2 * h) / g);
  if (t < first) return from - 0.5 * g * t * t;
  let left = t - first, v = Math.sqrt(2 * g * h) * 0.68;
  for (let i = 0; i < 5; i++) {
    const up = (2 * v) / g;
    if (left < up) return BALL + v * left - 0.5 * g * left * left;
    left -= up;
    v *= 0.68;
  }
  return BALL;
}

const SLAM = 1.72;
function dunk(t: number): Moment {
  const z = t < 0.8 ? mix(1.6, -2.5, t / 0.8) : mix(-2.5, -3.86, span(t, 0.86, SLAM));
  const lift = 1.14 * Math.sin((Math.min(1, Math.max(0, (t - 0.86) / (SLAM - 0.86))) * Math.PI) / 2);
  const fall = span(t, 2.62, 2.95);
  const root: Root = { at: [0.12, lift * (1 - fall * fall), z], yaw: Math.PI + span(t, 3.0, 3.4) * (Math.PI + 0.35) };
  const grip = toLocal(root, [RIM[0], 3.13, RIM[2] + 0.2]);
  const swing = Math.sin((t - SLAM) * 7) * Math.exp(-(t - SLAM) * 1.4) * 0.3;
  const slam = pose({
    hip: [0, 0.98, 0], spine: [-0.02, 1, 0.12], turn: [0.35, -0.1, 0.12],
    handL: [0.46, 1.3, 0.16], elbowL: [0.8, -1, 0], handR: grip, elbowR: [-1, 0, 0],
    footL: [0.15, 0.3, -0.36 + swing], footR: [-0.15, 0.42, -0.22 + swing * 1.2], toes: [1, 1, 1],
  });
  const body = t < 0.72
    ? stride(t * 2.3, true)
    : along([[0.72, stride(0.72 * 2.3, true)], [0.86, crouch], [1.28, cocked], [1.52, cocked], [SLAM, slam], [2.62, slam], [2.98, crouch], [3.3, roar]], t);

  let ball: V;
  if (t < 0.72) ball = toWorld(root, [-0.32, 1.0, 0.4]);
  else if (t < SLAM) {
    const wrist = toWorld(root, body.handR);
    const held = toWorld(root, add(body.handR, [0.08, 0.02, 0.16]));
    const over = add(wrist, [0, 0.13, 0.02]);
    ball = mixV(mixV(held, over, span(t, 0.95, 1.25)), [RIM[0], 3.24, RIM[2]], span(t, 1.52, SLAM));
  } else ball = [RIM[0] + Math.max(0, t - 2.3) * 0.5, dropped(Math.max(0, t - SLAM - 0.16), 3.1), RIM[2] + Math.max(0, t - 2.3) * 0.7];

  const views: View[] = [];
  if (t < 0.8) views.push({ camera: { eye: [2.7, 0.42, z - 1.5], at: [0, 1.05, z], half: [0.9, 1.15], roll: 0.1 }, burst: 0.55 });
  else if (t < 1.34) {
    // The take-off, in three panels.
    const face = toWorld(root, [body.hip[0], body.hip[1] + 0.77, body.hip[2] + 0.05]);
    const hand = toWorld(root, body.handR), foot = toWorld(root, body.footL);
    views.push(
      { edges: [0, 0, 0.36, 0.48], burst: 1, camera: { eye: add(face, [0.75, -0.05, -1.4]), at: face, half: [0.15, 0.24], roll: -0.12 } },
      { edges: [0.36, 0.48, 0.66, 0.78], burst: 0.8, camera: { eye: add(hand, [1.3, 0.1, -1.1]), at: add(hand, [0, 0, 0.02]), half: [0.24, 0.5], roll: 0.14 } },
      { edges: [0.66, 0.78, 1, 1], burst: 0.6, camera: { eye: add(foot, [1.5, 0.1, -0.7]), at: add(foot, [0, 0.12, 0]), half: [0.22, 0.42], roll: 0.1 } },
    );
  } else if (t < 2.62) {
    const push = span(t, 1.34, SLAM) * 0.4 - span(t, 1.95, 2.6) * 0.5;
    views.push({ camera: { eye: [1.75 - push * 0.4, 1.35 + push * 0.4, -6.5 + push], at: [0.05, 2.45, -4.05], half: [1.05, 1.45], roll: -0.16 }, burst: t < 2.05 ? 1 : 1 - span(t, 2.05, 2.5) });
  } else views.push({ camera: { eye: [-0.9, 0.7, 0.1], at: [0.08, 1.15, -3.86], half: [0.85, 1.2], roll: 0.05 }, burst: span(t, 3.1, 3.3) * (1 - span(t, 3.8, 4.1)) * 0.9 });

  return {
    root, pose: body, ball, spin: t * 1.5, views,
    stark: t >= SLAM && t < SLAM + 0.13,
    net: t < SLAM ? 0 : Math.exp(-(t - SLAM) * 2.2),
    streak: t > 1.4 && t < SLAM + 0.05,
  };
}

const NET = 2.02;
function shot(t: number): Moment {
  const up = t < 0.62 ? 0 : t < 1.42 ? Math.sin(((t - 0.62) / 0.8) * Math.PI) * 0.4 : 0;
  const root: Root = { at: [0, up, 0], yaw: mix(0.42, Math.PI, span(t, 0, 0.36)) };
  const gather = pose({ ...crouch, handL: [0.12, 1.0, 0.38], handR: [-0.12, 1.0, 0.34], footL: [0.16, 0.09, 0.06], footR: [-0.16, 0.09, 0.1], toes: [0, 0, 0] });
  const set = pose({
    hip: [0, 0.97, 0], spine: [0, 1, 0.02], turn: [-0.05, 0.05, 0.3],
    handL: [0.1, 1.9, 0.26], elbowL: [1, -0.5, 0.2], handR: [-0.12, 1.86, 0.14], elbowR: [-0.3, -1, 0.5], toes: [0.8, 0.8, 0],
  });
  const release = pose({ ...set, handL: [0.24, 1.8, 0.3], handR: [-0.12, 2.04, 0.24] });
  const body = along([[0, crouch], [0.36, gather], [0.6, gather], [0.95, set], [1.04, release], [1.5, release], [1.8, stand]], t);
  const flight = Math.min(1, Math.max(0, (t - 1.02) / (NET - 1.02)));
  let ball = toWorld(root, add(mixV(body.handL, body.handR, 0.5), [0, 0.1, 0.08]));
  if (flight > 0) {
    const from: V = [0.1, 2.5, -0.3];
    ball = mixV(from, RIM, flight);
    ball[1] += Math.sin(flight * Math.PI) * 1.15;
    if (flight >= 1) ball = [0, dropped(t - NET, 2.95), RIM[2]];
  }
  const camera: Camera = t < 1.3
    ? { eye: [1.9, 0.55, 2.5], at: [0.05, 1.55 + up * 0.5, -0.3], half: [0.95, 1.4], roll: 0.06 }
    : { eye: [1.15, 2.3, -2.5], at: [0, 2.86, RIM[2]], half: [0.62, 0.8], roll: -0.08 };
  return {
    root, pose: body, ball, spin: -t * 1.8, views: [{ camera, burst: t > NET ? 0.8 * (1 - span(t, NET + 0.2, NET + 0.55)) : 0 }],
    net: t < NET ? 0 : Math.exp(-(t - NET) * 3) * 0.7,
    streak: flight > 0 && flight < 1,
  };
}

function jump(t: number): Moment {
  const y = t < 0.72 ? 0 : t < 1.42 ? Math.sin(((t - 0.72) / 0.7) * Math.PI) * 0.82 : 0;
  const root: Root = { at: [0, y, 0], yaw: 0.4 };
  const deep = pose({ hip: [0, 0.58, -0.16], spine: [0, 1, 0.7], turn: [0, 0, 0.4], handL: [0.3, 0.86, -0.42], handR: [-0.3, 0.86, -0.42], footL: [0.17, 0.09, 0.02], footR: [-0.17, 0.09, 0.02] });
  const reach = pose({
    hip: [0, 1.0, 0], spine: [0.05, 1, 0], turn: [-0.1, -0.1, 0.5], handL: [0.4, 1.1, 0.1], handR: [-0.14, 2.06, 0.08], elbowR: [-1, 0, 0.4],
    footL: [0.12, 0.14, -0.1], footR: [-0.12, 0.12, -0.04], toes: [1.2, 1.2, 0.7],
  });
  const body = along([[0, stances.ready(0).pose], [0.45, deep], [0.62, deep], [0.85, reach], [1.25, reach], [1.45, deep], [1.9, stances.ready(0).pose]], t);
  return {
    root, pose: body, ball: resting,
    views: [{ camera: { eye: [-0.9, 0.35, 3.5], at: [-0.1, 1.45 + y * 0.6, 0], half: [0.8, 1.35], roll: 0.08 * span(t, 0.6, 0.9) }, burst: span(t, 0.7, 0.85) * (1 - span(t, 1.3, 1.5)) }],
  };
}

function pump(t: number): Moment {
  const root = home(0.2);
  const load = pose({ ...roar, handR: [-0.34, 1.75, 0.2], toes: [0, 0, 0] });
  return {
    root, pose: along([[0, load], [0.12, load], [0.24, roar], [0.62, roar], [0.95, stances.dribble(0).pose]], t),
    ball: toWorld(root, [0.34, 1.05, 0.2]),
    views: [{ camera: { eye: [-0.5, 1.15, 3.0 - span(t, 0.1, 0.25) * 0.5], at: [-0.05, 1.42, 0], half: [0.6, 0.85], roll: -0.06 }, burst: 1 - span(t, 0.6, 0.9) }],
  };
}

export const moves: Record<Move, Script> = {
  dunk: { seconds: 4.2, beat: { at: SLAM, name: "slam" }, play: dunk },
  shot: { seconds: 2.75, beat: { at: NET, name: "swish" }, play: shot },
  jump: { seconds: 2, beat: { at: 1, name: "peak" }, play: jump },
  pump: { seconds: 1, beat: { at: 0.2, name: "pump" }, play: pump },
};

// ── body ─────────────────────────────────────────────────────────────────────

export const PART = { plain: 0, jersey: 1, head: 2, ball: 3, shorts: 4, flat: 5, shoe: 6, sock: 7 } as const;
export type Rgb = [number, number, number];
const hex = (c: string): Rgb => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as Rgb;
export const COLOR = {
  skin: hex("#b06f45"), hair: hex("#221642"), kit: hex("#12b0a0"), trim: hex("#fff3d6"), shoe: hex("#fff3d6"),
  band: hex("#ffc02e"), ball: hex("#f4661b"), rim: hex("#ff4f1c"), net: hex("#fffaf0"), steel: hex("#e8e2f5"),
};

/** Two joined spheres, a and b. `side` is the axis `wide` stretches it along. */
export type Limb = (a: V, b: V, ra: number, rb: number, color: Rgb, part?: number, side?: V, wide?: number) => void;

export interface Head {
  center: V;
  left: V;
  up: V;
  front: V;
}

/** The middle joint of an arm or leg that has to reach from `a` to `b`, bent towards `pole`. */
function joint(a: V, b: V, l1: number, l2: number, pole: V): { mid: V; end: V } {
  const to = sub(b, a);
  const far = Math.hypot(...to) || 1e-4;
  const d = Math.min(far, (l1 + l2) * 0.998);
  const dir = unit(to);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const out = unit(add(pole, dir, -dot(pole, dir)));
  return { mid: add(add(a, dir, x), out, h), end: add(a, dir, d) };
}

const CURLS: V[] = Array.from({ length: 74 }, (_, i): V => {
  const y = 1 - (2 * i + 1) / 74, a = i * 2.39996, r = Math.sqrt(1 - y * y);
  return [Math.cos(a) * r, y, Math.sin(a) * r];
}).filter(([, y, z]) => y > 0.52 || (z < -0.28 && y > -0.35));

export function drawPlayer(root: Root, p: Pose, ball: V, limb: Limb): Head {
  const w = (v: V) => toWorld(root, v);
  const turned = (v: V) => sub(toWorld(root, v), root.at);
  const { skin, kit, trim, shoe, band, hair } = COLOR;
  const up = unit(turned(p.spine));
  const left = turned([1, 0, 0]);
  const ahead = turned([0, 0, 1]);
  const hip = w(p.hip);
  const chestLeft = unit(turned([Math.cos(p.turn[0]), 0, -Math.sin(p.turn[0])]));
  const neck = add(hip, up, 0.53);

  // Legs, shorts and shoes.
  for (const side of [1, -1]) {
    const start = add(add(hip, left, 0.095 * side), [0, -0.03, 0]);
    const foot = w(side > 0 ? p.footL : p.footR);
    const { mid: knee, end: ankle } = joint(start, foot, 0.455, 0.45, add(add(ahead, left, 0.22 * side), [0, 0.1, 0]));
    const pitch = side > 0 ? p.toes[0] : p.toes[1];
    const toe: V = unit(add([0, -Math.sin(pitch), 0], add(ahead, left, 0.18 * side), Math.cos(pitch)));
    const sole = unit(add([0, -1, 0], toe, toe[1]));
    limb(start, knee, 0.088, 0.062, skin);
    limb(knee, ankle, 0.06, 0.04, skin, PART.sock);
    limb(add(ankle, [0, 0.05, 0]), ankle, 0.05, 0.055, shoe);
    limb(add(add(ankle, toe, -0.045), sole, 0.04), add(add(ankle, toe, 0.17), sole, 0.05), 0.052, 0.045, shoe, PART.shoe, left, 1.05);
    limb(add(start, [0, 0.02, 0]), add(start, sub(knee, start), 0.78), 0.115, 0.125, kit, PART.shorts, left, 1);
  }
  limb(add(hip, left, 0.06), add(hip, left, -0.06), 0.13, 0.13, kit);
  // Trunk, neck and the slopes to the shoulders.
  limb(add(hip, up, 0.06), add(neck, up, -0.15), 0.13, 0.152, kit, PART.jersey, chestLeft, 1.28);
  limb(add(neck, up, -0.05), add(neck, up, 0.09), 0.062, 0.052, skin);

  for (const side of [1, -1]) {
    const shoulder = add(add(neck, up, -0.06), chestLeft, 0.2 * side);
    limb(add(neck, up, -0.02), shoulder, 0.055, 0.066, skin);
    const pole = turned(side > 0 ? p.elbowL : p.elbowR);
    const { mid: elbow, end: wrist } = joint(shoulder, w(side > 0 ? p.handL : p.handR), 0.3, 0.29, pole);
    limb(shoulder, elbow, 0.066, 0.048, skin);
    // A sleeve on the shooting arm.
    limb(elbow, wrist, 0.05, 0.032, side < 0 ? band : skin);

    const arm = unit(sub(wrist, elbow));
    const reach = sub(ball, wrist);
    const near = Math.max(0, 1 - Math.max(0, Math.hypot(...reach) - 0.2) / 0.12);
    const inward = unit(near > 0 ? reach : chestLeft.map((c) => -c * side) as V);
    const hand = unit(add(arm, inward, near * 0.7));
    const across = unit(cross(hand, inward));
    limb(add(wrist, hand, 0.012), add(wrist, hand, 0.07), 0.034, 0.038, skin, PART.plain, across, 1.2);
    for (let i = 0; i < 4; i++) {
      const k = i - 1.5;
      const base = add(add(wrist, hand, 0.095 - Math.abs(k) * 0.006), across, k * 0.021);
      const way = unit(add(add(hand, across, k * mix(0.1, 0.24, near)), inward, mix(0.55, 0.3, near)));
      limb(base, add(base, way, 0.062 - Math.abs(k) * 0.006), 0.0135, 0.0105, skin);
    }
    const thumb = add(add(wrist, hand, 0.04), across, -0.034 * side);
    limb(thumb, add(thumb, unit(add(add(hand, across, -0.9 * side), inward, 0.5)), 0.05), 0.0145, 0.012, skin);
  }

  // Head: turned by itself, kept closer to upright than the trunk.
  const yaw = root.yaw + p.turn[1], tip = p.turn[2] - 0.12;
  const front: V = [Math.sin(yaw) * Math.cos(tip), Math.sin(tip), Math.cos(yaw) * Math.cos(tip)];
  const headLeft: V = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const headUp = cross(front, headLeft);
  const center = add(add(add(neck, up, 0.12), headUp, 0.075), front, 0.025);
  limb(add(add(center, headUp, -0.055), front, 0.02), add(center, headUp, 0.03), 0.07, 0.108, skin, PART.head, headLeft, 0.95);
  for (const side of [1, -1]) {
    const ear = add(center, headLeft, 0.1 * side);
    limb(add(ear, headUp, -0.025), add(ear, headUp, 0.012), 0.016, 0.022, skin);
  }
  const crown = add(add(center, headUp, 0.034), front, -0.008);
  CURLS.forEach((c, i) => {
    const at = add(add(add(crown, headLeft, c[0] * 0.105), headUp, c[1] * 0.112), front, c[2] * 0.105);
    limb(at, add(at, headUp, 0.012), 0.036 + (i % 3) * 0.004, 0.034, hair);
  });
  // The knot of the headband.
  const knot = add(add(crown, front, -0.128), headUp, 0.02);
  for (const side of [1, -1]) limb(knot, add(add(knot, headLeft, 0.05 * side), headUp, -0.075), 0.014, 0.018, band);
  void trim;
  return { center, left: headLeft, up: headUp, front };
}

/** Pole, clear board, rim and net. `hit` swings the net. */
export function drawHoop(time: number, hit: number, limb: Limb): void {
  const { steel, rim, net } = COLOR;
  const [x, y, z] = RIM;
  const board = z - 0.38;
  limb([x, 0, z - 1.7], [x, 2.7, z - 1.7], 0.075, 0.075, steel);
  limb([x, 2.7, z - 1.7], [x, 3.25, board - 0.04], 0.06, 0.05, steel);
  const frame = (hw: number, y0: number, y1: number, r: number, c: Rgb) => {
    const corners: V[] = [[x - hw, y0, board], [x + hw, y0, board], [x + hw, y1, board], [x - hw, y1, board]];
    corners.forEach((c0, i) => limb(c0, corners[(i + 1) % 4], r, r, c));
  };
  frame(0.9, 2.9, 3.95, 0.03, steel);
  frame(0.3, 3.1, 3.52, 0.018, rim);
  limb([x, y, board], [x, y, z - 0.23], 0.03, 0.02, rim);
  const ring = (r: number, h: number, i: number, n: number, dx = 0): V => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * r + dx, h, z + Math.sin(a) * r];
  };
  for (let i = 0; i < 20; i++) limb(ring(0.232, y, i, 20), ring(0.232, y, i + 1, 20), 0.013, 0.013, rim);
  const wave = Math.sin(time * 17) * hit;
  const level = (k: number, i: number): V => {
    const f = k / 4;
    const wide = mix(0.226, 0.13, f) + Math.sin(f * Math.PI) * -0.02 + hit * 0.05 * Math.sin(f * 5 + time * 14);
    return ring(wide, y - f * (0.42 - wave * 0.16), i + (k % 2) / 2, 10, wave * 0.05 * f);
  };
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < 10; i++) {
      const next = k % 2 ? i + 1 : i;
      limb(level(k, i), level(k + 1, next), 0.0065, 0.0065, net, PART.flat);
      limb(level(k, i), level(k + 1, next - 1), 0.0065, 0.0065, net, PART.flat);
    }
}
