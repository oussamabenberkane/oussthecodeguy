import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GOURAYA, heightAt } from "@/components/bay-shape";
import { BEJAIA, LAMP_Y, LAMP_Z, LASTS, RESTED, THINGS, lampFor, stage, thingAt } from "@/components/lamplight-plan";
import { FLOATS, PARTS, PART, buildThings, cast, pose, stoneShadow, triangles } from "@/components/lamplight-shapes";
import { LANGS } from "@/lib/i18n";
import { translations } from "@/lib/translations";

const screens = [
  { width: 1440, narrow: false }, { width: 3440, narrow: false }, { width: 768, narrow: false }, { width: 375, narrow: true },
];

/** Height of a stone's shadow at `x`, from its outline: the first two points are its foot. */
function heightOf(outline: [number, number][], x: number) {
  const top = outline.slice(2).reverse();
  for (let i = 1; i < top.length; i++) {
    const [x0, y0] = top[i - 1], [x1, y1] = top[i];
    if (x >= x0 && x <= x1 && x1 > x0) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return 0;
}

describe("the mountain", () => {
  const stones = [0, 1, 2, 3, 4].map(stoneShadow);

  it("is the skyline once all five shadows meet, with no gap", () => {
    for (let x = 210; x < 1060; x += 5) {
      const highest = Math.max(...stones.map((s) => heightOf(s, (x - 636) * 0.0034)));
      expect(Math.abs(highest - heightAt(GOURAYA, x) * 0.0061), `at ${x}`).toBeLessThan(0.03);
    }
  });

  it("only meets where the lamp rests", () => {
    // Two points of neighbouring stones that share a place on the wall, seen from there and from a step aside.
    const [a, b] = [cast(0.2, 0.9, 0.56), cast(0.2, 0.9, 0.88)];
    const onWall = (p: number[], lamp: number) => lamp + ((p[0] - lamp) * LAMP_Z) / (LAMP_Z - p[2]);
    expect(onWall(a, 0)).toBeCloseTo(onWall(b, 0), 6);
    expect(Math.abs(onWall(a, 0.3) - onWall(b, 0.3))).toBeGreaterThan(0.3);
  });
});

describe("the ledge", () => {
  const mesh = buildThings();

  it("is built from sound triangles", () => {
    expect(mesh.vertices.every(Number.isFinite)).toBe(true);
    const count = mesh.vertices.length / FLOATS;
    expect(mesh.indices.every((i) => i < count)).toBe(true);
    expect(mesh.casting).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const n = mesh.vertices.subarray(i * FLOATS + 3, i * FLOATS + 6);
      expect(Math.hypot(...n)).toBeCloseTo(1, 3);
      expect(mesh.vertices[i * FLOATS + 13]).toBeLessThan(PARTS);
    }
  });

  it("cuts a hollow shape into triangles of the same area", () => {
    const ring: [number, number][] = [[0, 0], [4, 0], [4, 3], [2, 1], [0, 3]];
    const area = triangles(ring).reduce((sum, [a, b, c]) =>
      sum + ((ring[b][0] - ring[a][0]) * (ring[c][1] - ring[a][1]) - (ring[b][1] - ring[a][1]) * (ring[c][0] - ring[a][0])) / 2, 0);
    expect(area).toBeCloseTo(8);
  });

  for (const { width, narrow } of screens) for (const rtl of [false, true]) {
    it(`fits ${width}px${rtl ? ", right to left" : ""}`, () => {
      const on = stage(width, rtl, narrow);
      expect(on.half * 2 * on.unit).toBeCloseTo(width);
      const order = on.spots.map((s) => s.x);
      expect([...order].sort((a, b) => (rtl ? b - a : a - b))).toEqual(order);
      THINGS.forEach((_, i) => {
        expect(Math.abs(lampFor(on, i)[0])).toBeLessThan(on.half);
        expect(thingAt(on, on.spots[i].x * 1.06, 0.2)).toBe(i);
      });
      expect(lampFor(on, BEJAIA)).toEqual([on.spots[BEJAIA].x, LAMP_Y]);
      expect(thingAt(on, 0, 2.5)).toBe(-1);
    });

    it(`comes to rest after every touch at ${width}px${rtl ? ", right to left" : ""}`, () => {
      const on = stage(width, rtl, narrow), lamp = lampFor(on, BEJAIA);
      const calm = pose(on, lamp, THINGS.map(() => RESTED));
      expect(calm.parts).toHaveLength(PARTS * 16);
      THINGS.forEach((name, i) => {
        for (let age = 0; age <= LASTS[i]; age += 0.05) {
          const now = pose(on, lamp, THINGS.map((_, k) => (k === i ? age : RESTED)));
          expect([...now.parts, ...now.strings, ...now.buttons, now.net, now.typed, now.drawn].every(Number.isFinite), `${name} ${age}`).toBe(true);
          // The ball never leaves the ledge, and stays behind the lamp.
          expect(now.parts[PART.ball * 16 + 13]).toBeGreaterThan(0.08);
          expect(now.parts[PART.ball * 16 + 14]).toBeLessThan(LAMP_Z - 0.2);
        }
        // No jump when the move ends and the thing is called rested.
        const end = pose(on, lamp, THINGS.map((_, k) => (k === i ? LASTS[i] : RESTED)));
        end.parts.forEach((v, k) => {
          // The ball may end on another turn: its seams are all that shows.
          if (Math.floor(k / 16) !== PART.ball || k % 16 > 11) expect(Math.abs(v - calm.parts[k]), `${name} part ${Math.floor(k / 16)}`).toBeLessThan(0.012);
        });
      });
    });
  }

  it("has a still picture for each screen shape and direction", () => {
    for (const name of ["wide", "wide-rtl", "narrow", "narrow-rtl"]) expect(existsSync(`public/about/ledge-${name}-1.webp`)).toBe(true);
  });

  it("says something about every thing in every language", () => {
    for (const lang of LANGS) for (const thing of THINGS) {
      const said = translations[lang].ledge.things[thing];
      expect(said.name && said.title && said.text, `${lang} ${thing}`).toBeTruthy();
    }
  });
});
