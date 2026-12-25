// Where things stand in the About section's lamplight scene and where the lamp
// shows each one best. Small on purpose: the page needs it before the scene
// itself (lamplight-scene.ts, lamplight-shapes.ts) is loaded.
//
// Units: x along the wall, y up from the ledge, z out of the wall, which stands
// at z = 0. A guitar is a little over one unit tall.

export type Vec3 = [number, number, number];
export type Vec2 = [number, number];

/** In the order they stand on the ledge. */
export const THINGS = ["music", "code", "books", "bejaia", "basketball", "films", "games", "coaching"] as const;
export type Thing = (typeof THINGS)[number];
export const BEJAIA = THINGS.indexOf("bejaia");

export const LAMP_Z = 1.25;
/** The one height from which the stones' shadows meet. */
export const LAMP_Y = 0.18;
export const EYE: Vec3 = [0, 1.15, 9];
/** How far the ledge stands out, how thick it is, and how far it hangs below y = 0 on screen. */
export const LEDGE = { depth: 1.55, edge: 0.13, overhang: 0.42 };

/* ---- where everything stands -------------------------------------------- */

/** `at` runs from 0 to 1 along the ledge, from the side reading starts on. The labels use it too. */
export const WIDE = {
  units: 7.6,
  size: 1,
  /** How wide the mountain is. Its shadow only meets if this is a stretch along x. */
  ridge: 1,
  at: [0.072, 0.184, 0.303, 0.468, 0.692, 0.79, 0.868, 0.944],
  z: [0.55, 0.55, 0.4, 0, 0.5, 0.72, 0.65, 0.5],
};
const NARROW: typeof WIDE = {
  units: 5,
  size: 0.8,
  ridge: 0.76,
  at: [0.06, 0.145, 0.245, 0.43, 0.69, 0.787, 0.863, 0.942],
  z: [0.6, 0.6, 0.42, 0, 0.5, 0.75, 0.7, 0.55],
};
/** Pixels per unit stop growing here, so a very wide screen gets more ledge instead of bigger things. */
const BIGGEST = 340;

export type Stage = {
  /** Pixels per unit, and half the ledge's width in units. */
  unit: number;
  half: number;
  size: number;
  ridge: number;
  /** 1, or -1 where reading runs the other way. */
  way: number;
  spots: { x: number; z: number }[];
};

export function stage(width: number, rtl: boolean, narrow: boolean): Stage {
  const { units, size, ridge, at, z } = narrow ? NARROW : WIDE;
  const unit = Math.min(width / units, BIGGEST);
  const span = width / unit;
  return {
    unit,
    half: span / 2,
    size,
    ridge,
    way: rtl ? -1 : 1,
    // Things nearer the eye look further out, so they stand a little closer in.
    spots: at.map((a, i) => ({ x: ((rtl ? 1 - a : a) - 0.5) * span * (1 - z[i] / EYE[2]), z: z[i] })),
  };
}

/** Where the lamp shows a thing best: just outside it, so its shadow leans into the wall. */
export function lampFor(on: Stage, thing: number): Vec2 {
  const { x } = on.spots[thing];
  if (thing === BEJAIA) return [x, LAMP_Y];
  const limit = on.half - 0.12;
  return [Math.max(-limit, Math.min(limit, x + Math.sign(x || 1) * 0.34 * on.size)), 0.15];
}

/** Seconds each thing moves for after a touch. */
export const LASTS = [2.8, 2, 1.8, 0.45, 2.4, 1.1, 1.4, 1.5];
/** An age at which everything is long back at rest. */
export const RESTED = 99;

/** Which thing is at a point of the wall as seen on screen, or -1. */
export function thingAt(on: Stage, x: number, y: number) {
  let best = -1, near = Infinity;
  on.spots.forEach((spot, i) => {
    const wide = i === BEJAIA ? 0.95 * on.ridge : HALVES[i] * on.size, k = EYE[2] / (EYE[2] - spot.z);
    const off = Math.abs(x - spot.x * k);
    if (off < wide && off / wide < near && y < TALL[i] * on.size && y > -LEDGE.overhang) {
      best = i;
      near = off / wide;
    }
  });
  return best;
}
const HALVES = [0.24, 0.36, 0.33, 0, 0.45, 0.26, 0.28, 0.36];
const TALL = [1.25, 0.6, 0.8, 1, 1.4, 0.65, 0.55, 1.05];
