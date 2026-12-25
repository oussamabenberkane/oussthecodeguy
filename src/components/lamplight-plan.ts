// Where things stand in the About section's lamplight scene and where the lamp
// shows each one best. Small on purpose: the page needs it before the scene
// itself (lamplight-scene.ts, lamplight-shapes.ts) is loaded.
//
// Units: x along the wall, y up from the ledge, z out of the wall, which stands
// at z = 0. A guitar is a little over one unit tall.

export type Vec3 = [number, number, number];
export type Vec2 = [number, number];

/** In the order they stand on the ledge. */
export const THINGS = ["music", "code", "books", "basketball", "films", "games", "coaching"] as const;
export type Thing = (typeof THINGS)[number];

export const LAMP_Z = 1.25;
export const EYE: Vec3 = [0, 1.15, 9];
/** How far the ledge stands out, how thick it is, and how far it hangs below y = 0 on screen. */
export const LEDGE = { depth: 1.55, edge: 0.13, overhang: 0.42 };

/* ---- where everything stands -------------------------------------------- */

/** `at` runs from 0 to 1 along the ledge, from the side reading starts on. */
const WIDE = {
  units: 7,
  size: 1,
  at: [0.08, 0.21, 0.345, 0.505, 0.665, 0.79, 0.92],
  z: [0.55, 0.55, 0.45, 0.5, 0.72, 0.65, 0.5],
};
const NARROW: typeof WIDE = {
  units: 4.4,
  size: 0.8,
  at: [0.07, 0.2, 0.345, 0.5, 0.665, 0.79, 0.92],
  z: [0.6, 0.6, 0.45, 0.5, 0.75, 0.7, 0.55],
};
/** Pixels per unit stop growing here, so a very wide screen gets more ledge instead of bigger things. */
const BIGGEST = 340;
/** Units from the bottom edge to just above the hoop, the tallest thing. A low screen gets smaller things on a longer ledge. */
const HEADROOM = 1.95;

export type Stage = {
  /** Pixels per unit, and half the ledge's width in units. */
  unit: number;
  half: number;
  size: number;
  /** 1, or -1 where reading runs the other way. */
  way: number;
  spots: { x: number; z: number }[];
};

/** `height` is how much of the wall shows, in pixels. */
export function stage(width: number, rtl: boolean, narrow: boolean, height = Infinity): Stage {
  const { units, size, at, z } = narrow ? NARROW : WIDE;
  const unit = Math.min(width / units, BIGGEST, height / HEADROOM);
  const span = width / unit;
  return {
    unit,
    half: span / 2,
    size,
    way: rtl ? -1 : 1,
    // Things nearer the eye look further out, so they stand a little closer in.
    spots: at.map((a, i) => ({ x: ((rtl ? 1 - a : a) - 0.5) * span * (1 - z[i] / EYE[2]), z: z[i] })),
  };
}

/** Where the lamp waits: between the books and the hoop, so that shadows lean both ways. */
export const lampHome = (on: Stage): Vec2 => [(on.spots[2].x + on.spots[3].x) / 2, 0.17];

/** Where the lamp shows a thing best: just outside it, so its shadow leans into the wall. */
export function lampFor(on: Stage, thing: number): Vec2 {
  const { x } = on.spots[thing];
  const limit = on.half - 0.12;
  return [Math.max(-limit, Math.min(limit, x + Math.sign(x || 1) * 0.34 * on.size)), 0.15];
}

/** Seconds each thing moves for after a touch. */
export const LASTS = [2.8, 2, 1.8, 2.4, 1.1, 1.4, 1.5];
/** An age at which everything is long back at rest. */
export const RESTED = 99;

/** Which thing is at a point of the wall as seen on screen, or -1. */
export function thingAt(on: Stage, x: number, y: number) {
  let best = -1, near = Infinity;
  on.spots.forEach((spot, i) => {
    const wide = HALVES[i] * on.size, k = EYE[2] / (EYE[2] - spot.z);
    const off = Math.abs(x - spot.x * k);
    if (off < wide && off / wide < near && y < TALL[i] * on.size && y > -LEDGE.overhang) {
      best = i;
      near = off / wide;
    }
  });
  return best;
}
const HALVES = [0.24, 0.36, 0.33, 0.45, 0.26, 0.28, 0.36];
const TALL = [1.25, 0.6, 0.8, 1.4, 0.65, 0.55, 1.05];
