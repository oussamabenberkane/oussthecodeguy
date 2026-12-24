// The geometry both hourglasses share: a glass is a shape described by its
// half-width at each height, and knows how high a given amount of sand reaches.

export const W = 200;
export const H = 300;
export const MID = W / 2;
export const NECK = H / 2;
/** A "full" glass still leaves some air above the sand. */
export const FULL = 0.84;

const STEPS = 80;
const POINTS = 24;

export interface Glass {
  /** The two halves, as SVG paths. */
  upper: string;
  lower: string;
  /** How far from the neck a half is when this share of it lies nearer the neck. */
  reach: (share: number) => number;
}

/** `half(u)` is half the width of the glass, `u` of the way from the neck to the cap. */
export function blow(tall: number, half: (u: number) => number): Glass {
  /** Share of the glass below each height, counted from the neck. */
  const below: number[] = [0];
  for (let i = 1; i <= STEPS; i++) below.push(below[i - 1] + half((i - 0.5) / STEPS));
  const all = below[STEPS];
  for (let i = 0; i <= STEPS; i++) below[i] /= all;

  const outline = (side: 1 | -1) => {
    const at = (i: number, x: 1 | -1) =>
      `${(MID + x * half(i / POINTS)).toFixed(1)} ${(NECK + side * (i / POINTS) * tall).toFixed(1)}`;
    const up = Array.from({ length: POINTS + 1 }, (_, i) => at(i, -1));
    const down = Array.from({ length: POINTS + 1 }, (_, i) => at(POINTS - i, 1));
    return `M${[...up, ...down].join("L")}Z`;
  };

  return {
    upper: outline(-1),
    lower: outline(1),
    reach: (share) => {
      const i = below.findIndex((s) => s >= share);
      if (i <= 0) return i === 0 ? 0 : 1;
      return (i - 1 + (share - below[i - 1]) / (below[i] - below[i - 1])) / STEPS;
    },
  };
}

/** One frame: how full each half is (0 to 1), and what is in the air. */
export interface Moment {
  upper: number;
  lower: number;
  /** "round" runs from the upper glass, "pour" from above both. */
  falling: "round" | "pour" | null;
  /** Seconds of falling so far. */
  time: number;
  /** How fast time runs: 1 while the timer does, 0 once it is held. */
  pace: number;
}

/** The same "random" number for a grain in every frame. */
export const seeded = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const GRAINS = Array.from({ length: 70 }, (_, i) => ({
  start: seeded(i, 1),
  speed: 0.85 + seeded(i, 2) * 0.5,
  drift: seeded(i, 3) * 2 - 1,
  size: 0.7 + seeded(i, 4) * 0.9,
  bright: seeded(i, 5) > 0.55,
}));
