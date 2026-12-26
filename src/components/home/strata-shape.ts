// What the page and the renderer of the journey's rock agree on. Apart from
// strata-scene.ts, which is only loaded when the section is near.

/** The most layers and fossils the shader can draw. More layers join the last one. */
export const BEDS = 24;
export const FOSSILS = 2;
/** The brightest the rock gets (relative luminance), so light text stays above 4.5:1. */
export const BRIGHTEST = 0.12;

/** In CSS pixels from the top of the canvas. */
export type Rock = {
  count: number;
  /** Where each layer starts. */
  tops: Float32Array;
  /** Red, green and blue of each layer, 0 to 1, and how far it is open. */
  beds: Float32Array;
  /** Middle, radius and turn of each fossil; a radius of 0 is none. */
  fossils: Float32Array;
};
export type Light = { time: number; lamp: ArrayLike<number> };
