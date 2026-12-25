// The shape of the bay of Béjaïa, shared by the drawing (bay-of-bejaia.tsx) and
// the WebGL scene (bay-scene.ts), so that one can fade into the other. Units are
// those of the drawing: 1600 wide, 500 tall, y pointing down.

export type Point = [x: number, y: number];

export const WIDTH = 1600;
export const HEIGHT = 500;
// The land goes on past both sides of the drawing, for when it stands off centre.
export const LEFT = -400;
export const RIGHT = 2000;
export const SEA = 270; // where the water starts
export const LAMP: Point = [1000, 148]; // the light of Cap Carbon

export const GOURAYA: Point[] = [
  [LEFT, 246], [-320, 238], [-240, 226], [-170, 229], [-90, 210], [0, 205], [90, 190], [170, 196], [260, 168], [340, 150], [420, 120], [480, 96], [540, 70],
  [580, 52], [610, 44], [650, 58], [700, 84], [750, 98], [800, 120], [840, 112], [870, 128],
  [910, 160], [945, 176], [975, 168], [1000, 164], [1025, 170], [1045, 200], [1060, 236], [1072, SEA],
];

// The mountains across the bay.
export const FAR: Point[] = [
  [960, SEA], [1040, 246], [1150, 232], [1240, 212], [1330, 222], [1420, 194], [1500, 207], [1600, 186],
  [1690, 200], [1780, 192], [1890, 216], [RIGHT, 224],
];

/** The fort on the summit, from its left foot to its right one. */
export const FORT: Point[] = [
  [598, 50], [598, 39], [603, 39], [603, 42], [607, 42], [607, 39], [613, 39], [613, 42], [617, 42],
  [617, 39], [622, 39], [622, 50],
];

/** Evenly scattered numbers from 0 to 1, the same on every render. */
const scatter = (i: number, step: number) => (i * step) % 1;

/** Windows: closer together near the water, none higher than the lower slopes. */
export const townWindows = (count: number) =>
  Array.from({ length: count }, (_, i): Point => [
    Math.round(290 + scatter(i + 1, 0.618034) * 590),
    Math.round(262 - scatter(i + 1, 0.754878) ** 2 * 66),
  ]);

/** Height of a ridge above the sea at `x`; 0 where there is none. */
export function heightAt(ridge: Point[], x: number) {
  for (let i = 1; i < ridge.length; i++) {
    const [x0, y0] = ridge[i - 1], [x1, y1] = ridge[i];
    if (x >= x0 && x <= x1 && x1 > x0) return SEA - (y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
  }
  return 0;
}
