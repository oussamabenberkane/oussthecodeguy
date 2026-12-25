import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LAMP_Z, LASTS, RESTED, THINGS, lampFor, lampHome, stage, thingAt } from "@/components/lamplight-plan";
import { FLOATS, PARTS, PART, buildThings, pose, triangles } from "@/components/lamplight-shapes";
import { LANGS } from "@/lib/i18n";
import { translations } from "@/lib/translations";

const screens = [
  { width: 1440, narrow: false }, { width: 3440, narrow: false }, { width: 768, narrow: false }, { width: 375, narrow: true },
];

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
      expect(Math.abs(lampHome(on)[0])).toBeLessThan(on.half / 2);
      expect(thingAt(on, 0, 2.5)).toBe(-1);
    });

    it(`comes to rest after every touch at ${width}px${rtl ? ", right to left" : ""}`, () => {
      const on = stage(width, rtl, narrow), lamp = lampHome(on);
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

  it("keeps the tallest thing on a low screen", () => {
    for (const rtl of [false, true]) {
      const on = stage(1366, rtl, false, 300);
      expect(on.unit * 1.9).toBeLessThan(300);
      expect(on.half * 2 * on.unit).toBeCloseTo(1366);
      THINGS.forEach((_, i) => expect(thingAt(on, on.spots[i].x * 1.06, 0.2)).toBe(i));
    }
    // With room to spare the height changes nothing.
    expect(stage(1440, false, false, 600)).toEqual(stage(1440, false, false));
  });

  it("has a still picture for each screen shape and direction", () => {
    for (const name of ["wide", "wide-rtl", "narrow", "narrow-rtl"]) expect(existsSync(`public/about/ledge-${name}-2.webp`)).toBe(true);
  });

  it("is the first of the reel's six steps, and described, in every language", () => {
    for (const lang of LANGS) {
      expect(translations[lang].passions.scenes).toHaveLength(6);
      expect(translations[lang].passions.picture, lang).toBeTruthy();
    }
  });
});
