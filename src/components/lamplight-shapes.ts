// The things on the ledge in the About section, shared by the WebGL scene
// (lamplight-scene.ts) and the script that draws its still picture
// (scripts/about/still.mjs). Units are those of lamplight-plan.ts.

import { GOURAYA, heightAt } from "./bay-shape";
import { BEJAIA, LAMP_Y, LAMP_Z, THINGS, type Stage, type Thing, type Vec2, type Vec3 } from "./lamplight-plan";

type Mat = number[]; // 4x4, column by column

/* ---- matrices ------------------------------------------------------------ */

const mul = (a: Mat, b: Mat): Mat => {
  const out = new Array<number>(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return out;
};
const all = (...list: Mat[]) => list.reduce(mul);
const move = (x: number, y: number, z: number): Mat => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const size = (x: number, y = x, z = x): Mat => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const turnX = (a: number): Mat => [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1];
const turnY = (a: number): Mat => [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1];
const turnZ = (a: number): Mat => [Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const SAME = move(0, 0, 0);

/* ---- parts, and how they move -------------------------------------------- */

export const PART = {
  guitar: 0, hoop: 1, ball: 2, clap: 3, arm: 4, books: 5, page: 6, pad: 7, stickL: 8, stickR: 9,
  laptop: 10, lid: 11, board: 12, stones: 13, foot: 14, stem: 15, bulb: 16,
};
export const PARTS = 17;

/** What the shaders do with a vertex: strings count up from `string`, buttons from `button`. */
export const KIND = { plain: 0, ball: 1, screen: 2, board: 3, glow: 4, wood: 5, string: 10, net: 16, button: 20 };

const BALL = 0.11;
const RING: Vec3 = [-0.1, 0.92, 0.09];
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const after = (age: number, start: number, decay: number) => (age < start ? 0 : Math.exp((start - age) * decay));

/** The shot: up and over, down through the net, two bounces home. */
function shot(age: number, way: number): Vec3 {
  const home: Vec3 = [RING[0] + way * 0.36, BALL, 0.24];
  const over: Vec3 = [RING[0], RING[1] + 0.12, RING[2]];
  const under: Vec3 = [RING[0], BALL, RING[2]];
  const middle: Vec3 = [RING[0] + way * 0.24, BALL, 0.2];
  const legs: [end: number, from: Vec3, to: Vec3, rise: number][] = [
    [0.68, home, over, 0.55], [1.08, over, under, 0], [1.62, under, middle, 0.3], [2, middle, home, 0.09],
  ];
  let start = 0;
  for (const [end, from, to, rise] of legs) {
    if (age < end) {
      const s = (age - start) / (end - start), fall = rise ? s : s ** 1.7;
      return [from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * fall + rise * 4 * s * (1 - s), from[2] + (to[2] - from[2]) * s];
    }
    start = end;
  }
  return home;
}

export type Pose = {
  /** One matrix per part, end to end. */
  parts: Float32Array;
  strings: Float32Array;
  net: number;
  buttons: Float32Array;
  /** How much of the code and of the drawn play is there, 0 to 1. */
  typed: number;
  drawn: number;
};

/** Everything's place, from the lamp and the seconds since each thing was touched. */
export function pose(on: Stage, lamp: Vec2, ages: ArrayLike<number>): Pose {
  const stand = (thing: Thing, turn = 0) => {
    const spot = on.spots[THINGS.indexOf(thing)];
    return all(move(spot.x, 0, spot.z), turnY(turn), size(on.size));
  };
  const [music, code, books, , ball, films, games, coaching] = Array.from(ages);
  const at: Mat[] = [];

  at[PART.guitar] = all(stand("music", 0.12), move(0, 0.035, 0), turnX(-0.13), turnZ(-0.05 + 0.045 * after(music, 0, 3) * Math.sin(music * 15)));

  const court = stand("basketball");
  const where = shot(ball, on.way);
  at[PART.hoop] = all(court, turnX(0.03 * after(ball, 0.66, 5) * Math.sin((ball - 0.66) * 22)));
  at[PART.ball] = all(court, move(...where), turnY(0.5), turnX(0.35 - 7 * Math.min(ball, 2) * (ball < 2 ? 1 : 0)), turnZ(0.4));

  // The arm lifts a little, snaps shut, waits and opens again.
  const lift = films < 0.1 ? 0.42 + films * 2.4 : films < 0.17 ? 0.66 * (1 - (films - 0.1) / 0.07) : 0.42 * smooth((films - 0.5) / 0.5);
  at[PART.clap] = all(stand("films", -0.14), move(0, 0, 0), turnX(-0.16));
  at[PART.arm] = all(at[PART.clap], move(-0.2, 0.335, 0), turnZ(lift));

  at[PART.books] = stand("books", 0.05);
  const page = 0.62 + (Math.PI - 1.1) * (smooth(books / 0.65) - smooth((books - 0.95) / 0.75));
  at[PART.page] = all(at[PART.books], move(0, 0.415, 0), turnZ(page));

  const buzz = after(games, 0, 3.2), push = 0.35 * after(games, 0, 2.6);
  at[PART.pad] = all(stand("games", -0.08), move(0.012 * buzz * Math.sin(games * 70), 0.3, 0), turnX(-0.3), turnZ(0.05 * buzz * Math.sin(games * 23)));
  at[PART.stickL] = all(at[PART.pad], move(-0.075, -0.035, 0.04), turnX(push * Math.sin(games * 9)), turnY(push * Math.cos(games * 9)));
  at[PART.stickR] = all(at[PART.pad], move(0.075, -0.035, 0.04), turnX(push * Math.cos(games * 11)), turnY(push * Math.sin(games * 11)));

  const nod = code < 0.5 ? Math.sin((code / 0.5) * Math.PI) : 0;
  at[PART.laptop] = stand("code", 0.1);
  at[PART.lid] = all(at[PART.laptop], move(0, 0.075, -0.17), turnX(-0.24 + 0.95 * nod));

  at[PART.board] = all(stand("coaching", -0.12), turnZ(0.05 * after(coaching, 0, 3.5) * Math.sin(coaching * 13)));

  at[PART.stones] = all(move(on.spots[BEJAIA].x, 0, 0), size(on.ridge, 1, 1));

  at[PART.foot] = move(lamp[0], 0, LAMP_Z);
  at[PART.stem] = all(at[PART.foot], size(1, lamp[1], 1));
  at[PART.bulb] = all(at[PART.foot], move(0, lamp[1], 0));

  const strings = new Float32Array(6), buttons = new Float32Array(4);
  for (let i = 0; i < 6; i++) strings[i] = 0.011 * after(music, i * 0.05, 2.2) * Math.sin((music - i * 0.05) * (62 + i * 9));
  for (let i = 0; i < 4; i++) buttons[i] = games < 1.3 ? smooth(1 - Math.abs(games - 0.12 - i * 0.2) / 0.16) : 0;
  return {
    parts: new Float32Array(at.flat()),
    strings,
    net: 0.05 * after(ball, 0.72, 4) * Math.sin((ball - 0.72) * 19),
    buttons,
    typed: code < 0.2 ? 0 : clamp((code - 0.2) / 1.6),
    drawn: clamp((coaching - 0.05) / 1.25),
  };
}

/* ---- modelling ----------------------------------------------------------- */

type Paint = Vec3 | ((p: Vec3) => Vec3);
type Look = { part: number; paint: Paint; kind?: number; gloss?: number };

/** Colours are kept in linear light; the shader turns them back. */
const hex = (value: string): Vec3 =>
  [1, 3, 5].map((i) => (parseInt(value.slice(i, i + 2), 16) / 255) ** 2.2) as Vec3;

/** Floats per vertex: place 3, normal 3, colour 3, kind, gloss, u, v, part. */
export const FLOATS = 14;
export type Mesh = { vertices: Float32Array; indices: Uint32Array; /** The first ones cast shadows. */ casting: number };

function modeller() {
  const vertices: number[] = [];
  const casting: number[] = [], plain: number[] = [];
  let shadow = true;
  let place = SAME;

  const vertex = (p: Vec3, n: Vec3, look: Look, u = 0, v = 0) => {
    const m = place;
    const at: Vec3 = [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]) as Vec3;
    const up: Vec3 = [0, 1, 2].map((r) => m[r] * n[0] + m[4 + r] * n[1] + m[8 + r] * n[2]) as Vec3;
    const long = Math.hypot(...up) || 1;
    const colour = typeof look.paint === "function" ? look.paint(p) : look.paint;
    vertices.push(...at, up[0] / long, up[1] / long, up[2] / long, ...colour, look.kind ?? 0, look.gloss ?? 0.15, u, v, look.part);
    return vertices.length / FLOATS - 1;
  };
  const face = (...corners: number[]) => {
    const list = shadow ? casting : plain;
    for (let i = 2; i < corners.length; i++) list.push(corners[0], corners[i - 1], corners[i]);
  };
  /** Joins rows of vertices into a skin. */
  const skin = (rows: number[][], closed: boolean) => {
    for (let r = 1; r < rows.length; r++) {
      const a = rows[r - 1], b = rows[r], n = a.length;
      for (let i = 0; i < (closed ? n : n - 1); i++) face(a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]);
    }
  };

  /** A box with rounded edges, around the origin. */
  const box = (w: number, h: number, d: number, round: number, look: Look) => {
    const r = Math.min(round, w / 2, h / 2, d / 2), steps = 2, rows: number[][] = [];
    for (let half = 0; half < 2; half++) for (let k = 0; k <= steps; k++) {
      const lat = ((half + k / steps) * Math.PI) / 2, row: number[] = [];
      const sy = half ? -1 : 1;
      for (let quarter = 0; quarter < 4; quarter++) for (let j = 0; j <= steps; j++) {
        const lon = ((quarter + j / steps) * Math.PI) / 2;
        const n: Vec3 = [Math.sin(lat) * Math.cos(lon), Math.cos(lat), Math.sin(lat) * Math.sin(lon)];
        const sx = quarter === 0 || quarter === 3 ? 1 : -1, sz = quarter < 2 ? 1 : -1;
        row.push(vertex([sx * (w / 2 - r) + n[0] * r, sy * (h / 2 - r) + n[1] * r, sz * (d / 2 - r) + n[2] * r], n, look));
      }
      rows.push(row);
    }
    skin(rows, true);
    face(...rows[0]);
    face(...rows[rows.length - 1]);
  };

  /** Turns a profile of [radius, height] around the y axis. Each step gets its own flat or soft edge. */
  const lathe = (profile: Vec2[], look: Look, around = 24) => {
    const slope = profile.slice(1).map(([r, y], i): Vec2 => {
      const dr = r - profile[i][0], dy = y - profile[i][1], long = Math.hypot(dr, dy) || 1;
      return [dy / long, -dr / long];
    });
    const soft = (i: number, own: Vec2): Vec2 => {
      const a = slope[i - 1], b = slope[i];
      if (!a || !b || a[0] * b[0] + a[1] * b[1] < 0.75) return own;
      const long = Math.hypot(a[0] + b[0], a[1] + b[1]);
      return [(a[0] + b[0]) / long, (a[1] + b[1]) / long];
    };
    slope.forEach((own, i) => {
      const rows = [i, i + 1].map((k) => {
        const [r, y] = profile[k], [out, up] = soft(k, own);
        return Array.from({ length: around }, (_, j) => {
          const a = (j / around) * Math.PI * 2;
          return vertex([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * out, up, Math.sin(a) * out], look);
        });
      });
      skin(rows, true);
    });
  };

  const sphere = (r: number, look: Look, around = 32) => {
    const rows = Array.from({ length: around / 2 + 1 }, (_, i) => {
      const lat = (i / (around / 2)) * Math.PI;
      return Array.from({ length: around }, (_, j) => {
        const lon = (j / around) * Math.PI * 2;
        const n: Vec3 = [Math.sin(lat) * Math.cos(lon), Math.cos(lat), Math.sin(lat) * Math.sin(lon)];
        return vertex([n[0] * r, n[1] * r, n[2] * r], n, look);
      });
    });
    skin(rows, true);
  };

  /** A round bar along a path. `weight` is how much each point swings, for strings and the net. */
  const tube = (path: Vec3[], r: number, look: Look, sides = 8, closed = false, weight?: (i: number) => number) => {
    const rows = path.map((p, i) => {
      const a = path[closed ? (i + path.length - 1) % path.length : Math.max(0, i - 1)];
      const b = path[closed ? (i + 1) % path.length : Math.min(path.length - 1, i + 1)];
      const along = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const side = unit(cross(along, Math.abs(along[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1]));
      const up = cross(side, along);
      return Array.from({ length: sides }, (_, j) => {
        const t = (j / sides) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
        const n: Vec3 = [side[0] * c + up[0] * s, side[1] * c + up[1] * s, side[2] * c + up[2] * s];
        return vertex([p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n, look, weight?.(i) ?? 0);
      });
    });
    if (closed) rows.push(rows[0]);
    skin(rows, true);
    if (!closed) {
      face(...rows[0]);
      face(...rows[rows.length - 1]);
    }
  };

  /** A flat shape with thickness and a front edge rounded over `bevel`, `round` deep. `put` may bend where its points land. */
  const plate = (outline: Vec2[], back: number, front: number, bevel: number, look: Look, rim: Paint = look.paint, round = bevel, put = (x: number, y: number, z: number): Vec3 => [x, y, z]) => {
    let area = 0;
    outline.forEach(([x, y], i) => {
      const [x1, y1] = outline[(i + 1) % outline.length];
      area += x * y1 - x1 * y;
    });
    const ring = area > 0 ? outline : [...outline].reverse();
    const count = ring.length;
    const out = ring.map((_, i): Vec2 => {
      const a = ring[(i + count - 1) % count], b = ring[i], c = ring[(i + 1) % count];
      const e: Vec2 = unit2([b[1] - a[1], a[0] - b[0]]), f: Vec2 = unit2([c[1] - b[1], b[0] - c[0]]);
      return unit2([e[0] + f[0], e[1] + f[1]]);
    });
    const row = (inset: number, z: number, lean: number, paint: Paint) => ring.map(([x, y], i) => {
      const [nx, ny] = out[i], flat = Math.sqrt(1 - lean * lean);
      return vertex(put(x - nx * inset, y - ny * inset, z), [nx * flat, ny * flat, lean], { ...look, paint });
    });
    const steps = bevel > 0.02 ? 6 : 2;
    skin([row(0, back, 0, rim), ...Array.from({ length: steps + 1 }, (_, k) => {
      const a = (k / steps) * (Math.PI / 2);
      return row(bevel * (1 - Math.cos(a)), front - round * (1 - Math.sin(a)), Math.sin(a), k < steps ? rim : look.paint);
    })], true);
    const inner = ring.map(([x, y], i): Vec2 => [x - out[i][0] * bevel, y - out[i][1] * bevel]);
    const flat = inner.map(([x, y]) => vertex(put(x, y, front), [0, 0, 1], look));
    for (const [a, b, c] of triangles(inner)) face(flat[a], flat[b], flat[c]);
  };

  /** A flat picture facing out: the shader draws what is on it from u and v. */
  const picture = (w: number, h: number, z: number, look: Look) => {
    const corners: Vec2[] = [[0, 0], [1, 0], [1, 1], [0, 1]];
    face(...corners.map(([u, v]) => vertex([(u - 0.5) * w, (v - 0.5) * h, z], [0, 0, 1], look, u, v)));
  };

  return {
    box, lathe, sphere, tube, plate, picture,
    at: (m: Mat, draw: () => void) => {
      const before = place;
      place = mul(place, m);
      draw();
      place = before;
    },
    /** Thin or shining things that throw no shadow of their own. */
    unshadowed: (draw: () => void) => {
      shadow = false;
      draw();
      shadow = true;
    },
    done: (): Mesh => ({
      vertices: new Float32Array(vertices),
      indices: new Uint32Array([...casting, ...plain]),
      casting: casting.length,
    }),
  };
}

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: Vec3): Vec3 => {
  const long = Math.hypot(...v) || 1;
  return [v[0] / long, v[1] / long, v[2] / long];
};
const unit2 = (v: Vec2): Vec2 => {
  const long = Math.hypot(...v) || 1;
  return [v[0] / long, v[1] / long];
};

/** Cuts a shape without holes into triangles, ear by ear. */
export function triangles(ring: Vec2[]) {
  const left = ring.map((_, i) => i), out: [number, number, number][] = [];
  const turn = (a: Vec2, b: Vec2, c: Vec2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  while (left.length > 3) {
    const n = left.length;
    let ear = left.findIndex((_, i) => {
      const ia = left[(i + n - 1) % n], ib = left[i], ic = left[(i + 1) % n];
      const a = ring[ia], b = ring[ib], c = ring[ic];
      if (turn(a, b, c) <= 1e-12) return false;
      return !left.some((k) => k !== ia && k !== ib && k !== ic
        && turn(a, b, ring[k]) >= 0 && turn(b, c, ring[k]) >= 0 && turn(c, a, ring[k]) >= 0);
    });
    if (ear < 0) ear = 0; // only slivers are left
    out.push([left[(ear + n - 1) % n], left[ear], left[(ear + 1) % n]]);
    left.splice(ear, 1);
  }
  out.push([left[0], left[1], left[2]]);
  return out;
}

/** A soft closed line through the points. */
function curve(points: Vec2[], steps = 5): Vec2[] {
  const n = points.length;
  return points.flatMap((_, i) => {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]);
    return Array.from({ length: steps }, (_, k): Vec2 => {
      const t = k / steps;
      const mix = (p: number, q: number, r: number, s: number) =>
        0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3);
      return [mix(a[0], b[0], c[0], d[0]), mix(a[1], b[1], c[1], d[1])];
    });
  });
}
/** Half an outline, going up the right side, and its mirror image. */
const mirrored = (half: Vec2[]): Vec2[] => [...half, ...half.filter(([x]) => x > 0.001).reverse().map(([x, y]): Vec2 => [-x, y])];
const circle = (r: number, y = 0, count = 28): Vec2[] =>
  Array.from({ length: count }, (_, i) => [Math.cos((i / count) * Math.PI * 2) * r, y + Math.sin((i / count) * Math.PI * 2) * r]);

/* ---- the mountain -------------------------------------------------------- */

const MOUNTAIN = { middle: 636, wide: 0.0034, tall: 0.0061 };
/** Where one stone's piece of the skyline ends and the next begins, and how far each stands from the wall. */
const CUTS = [205, 400, 540, 690, 865, 1072];
const DEPTHS = [0.56, 0.84, 0.64, 0.88, 0.5];
const THICK = 0.15;
/** The fort and the lighthouse, as corners of their shadows: x in the drawing's units, y above the sea. */
const LANDMARKS: Vec2[][] = [
  [[592, 205], [628, 205], [628, 240], [620, 240], [620, 234], [614, 234], [614, 240], [606, 240], [606, 234], [600, 234], [600, 240], [592, 240]],
  [[993, 90], [1007, 90], [1005, 126], [1008, 126], [1008, 131], [1004, 131], [1004, 138], [1000, 143], [996, 138], [996, 131], [992, 131], [992, 126], [995, 126]],
];

/** How much larger than itself a thing's shadow is. */
const grows = (z: number) => LAMP_Z / (LAMP_Z - z);

/**
 * The outline of the shadow one stone throws, in wall units around the lamp.
 * It follows the skyline between its two cuts and falls away past them, behind
 * its neighbours, so that together they draw the mountain and nothing more.
 */
export function stoneShadow(i: number): Vec2[] {
  const from = CUTS[i], to = CUTS[i + 1], past = 46;
  const first = i === 0, last = i === DEPTHS.length - 1;
  const start = from - (first ? 60 : past), end = to + (last ? 0 : past);
  const xs = new Set<number>([from, to]);
  for (let k = 0; k <= 26; k++) xs.add(start + ((end - start) * k) / 26);
  const top = [...xs].sort((a, b) => a - b).map((x): Vec2 => {
    const out = x < from ? (from - x) / (from - start) : x > to ? (x - to) / (end - to) : 0;
    const round = 0.42 + 0.58 * Math.sqrt(Math.max(0, 1 - out * out));
    return [(x - MOUNTAIN.middle) * MOUNTAIN.wide, Math.max(heightAt(GOURAYA, x) * round, 9) * MOUNTAIN.tall];
  });
  return [[top[0][0], -3], [top[top.length - 1][0], -3], ...top.reverse()];
}

/** Where a point of the shadow comes from at depth `z`: the same ray from the lamp, whatever the depth. */
export const cast = (x: number, y: number, z: number): Vec3 =>
  [x / grows(z), Math.max(0, LAMP_Y + (y - LAMP_Y) / grows(z)), z];

/* ---- the things ---------------------------------------------------------- */

/** Builds everything that stands on the ledge, the lamp included. */
export function buildThings(): Mesh {
  const m = modeller();
  const cream = hex("#efe2c8"), ink = hex("#1d1a22"), brass = hex("#c99a4b"), steel = hex("#a9adb8");

  // A guitar on a small stand.
  {
    const part = PART.guitar;
    const spruce = hex("#d79a4e"), rosewood = hex("#4b2417"), ebony = hex("#241613"), dark = hex("#120b0b");
    const body = curve(mirrored([[0, 0], [0.13, 0.012], [0.205, 0.085], [0.2, 0.18], [0.142, 0.27], [0.142, 0.325], [0.162, 0.4], [0.115, 0.478], [0, 0.492]]), 5);
    m.plate(body, -0.05, 0.05, 0.012, { part, paint: ([x, y]) => {
      const grain = 1 + 0.07 * Math.sin(x * 190 + Math.sin(y * 9));
      return [spruce[0] * grain, spruce[1] * grain, spruce[2] * grain];
    }, gloss: 0.6 }, rosewood);
    m.unshadowed(() => {
      m.plate(circle(0.064, 0.31), 0.045, 0.0512, 0.001, { part, paint: rosewood, gloss: 0.4 });
      m.plate(circle(0.057, 0.31), 0.045, 0.0522, 0.001, { part, paint: cream, gloss: 0.4 });
      m.plate(circle(0.05, 0.31), 0.045, 0.0532, 0.001, { part, paint: dark, gloss: 0 });
      m.at(move(0, 0.13, 0.055), () => m.box(0.13, 0.024, 0.014, 0.005, { part, paint: ebony }));
      m.at(move(0, 0.137, 0.063), () => m.box(0.092, 0.006, 0.006, 0.002, { part, paint: cream }));
    });
    m.at(move(0, 0.73, 0.045), () => m.box(0.05, 0.53, 0.035, 0.012, { part, paint: rosewood, gloss: 0.4 }));
    m.at(move(0, 0.685, 0.063), () => m.box(0.05, 0.62, 0.01, 0.003, { part, paint: ebony, gloss: 0.4 }));
    m.unshadowed(() => {
      for (let i = 1; i <= 13; i++) {
        const y = 0.995 - 0.858 * (1 - 2 ** (-i / 12));
        if (y > 0.4) m.at(move(0, y, 0.069), () => m.box(0.048, 0.004, 0.003, 0.001, { part, paint: steel, gloss: 0.8 }));
      }
      for (let i = 0; i < 6; i++) {
        const low = (i - 2.5) * 0.013, high = (i - 2.5) * 0.0072;
        const path = Array.from({ length: 13 }, (_, k): Vec3 => [low + ((high - low) * k) / 12, 0.137 + (0.86 * k) / 12, 0.0735]);
        m.tube(path, 0.0022 - i * 0.00012, { part, paint: hex("#e9d9b4"), gloss: 0.9, kind: KIND.string + i }, 4, false, (k) => Math.sin((k / 12) * Math.PI));
      }
    });
    m.at(all(move(0, 0.99, 0.05), turnX(-0.14)), () => {
      m.plate([[-0.03, 0], [0.03, 0], [0.043, 0.05], [0.04, 0.165], [0.018, 0.178], [0, 0.168], [-0.018, 0.178], [-0.04, 0.165], [-0.043, 0.05]], -0.015, 0.012, 0.004, { part, paint: rosewood, gloss: 0.5 });
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
        m.at(move(side * 0.056, 0.05 + k * 0.042, -0.002), () => m.box(0.03, 0.017, 0.012, 0.005, { part, paint: brass, gloss: 0.9 }));
      }
    });
    for (const side of [-1, 1]) {
      m.tube([[side * 0.05, 0.3, -0.06], [side * 0.15, -0.035, -0.17]], 0.009, { part, paint: ink, gloss: 0.4 });
      m.tube([[side * 0.09, -0.03, -0.08], [side * 0.09, -0.022, 0.075], [side * 0.09, 0.02, 0.085]], 0.009, { part, paint: ink, gloss: 0.4 });
    }
  }

  // A laptop on two books' worth of riser.
  {
    const shell = hex("#8d92a0"), wood = hex("#7d4a2a");
    m.at(move(0, 0.025, 0), () => m.box(0.5, 0.05, 0.3, 0.01, { part: PART.laptop, paint: wood, kind: KIND.wood }));
    m.at(move(0, 0.064, 0.01), () => m.box(0.62, 0.022, 0.4, 0.009, { part: PART.laptop, paint: shell, gloss: 0.7 }));
    m.unshadowed(() => {
      for (let r = 0; r < 4; r++) for (let k = 0; k < 11; k++) {
        m.at(move((k - 5) * 0.048, 0.077, -0.1 + r * 0.045), () => m.box(0.04, 0.006, 0.036, 0.002, { part: PART.laptop, paint: ink, gloss: 0.3 }));
      }
    });
    m.at(move(0, 0.205, 0), () => m.box(0.62, 0.41, 0.018, 0.009, { part: PART.lid, paint: shell, gloss: 0.7 }));
    m.unshadowed(() => m.at(move(0, 0.208, 0), () => {
      m.picture(0.6, 0.39, 0.0095, { part: PART.lid, paint: ink, gloss: 0.5 });
      m.picture(0.57, 0.355, 0.0102, { part: PART.lid, paint: ink, kind: KIND.screen });
    }));
  }

  // A pile of books with one lying open on top.
  {
    const part = PART.books;
    const leaf: Paint = ([, y]) => {
      const line = 0.86 + 0.14 * Math.sin(y * 900);
      return [cream[0] * line, cream[1] * line, cream[2] * line];
    };
    const pile: [y: number, h: number, w: number, d: number, turn: number, x: number, colour: string][] = [
      [0, 0.1, 0.52, 0.36, 0.05, 0, "#28566b"], [0.1, 0.075, 0.46, 0.34, -0.09, -0.015, "#b4532f"],
      [0.175, 0.095, 0.49, 0.35, 0.03, 0.02, "#d6a344"], [0.27, 0.065, 0.42, 0.32, -0.05, -0.01, "#5d6b3a"],
    ];
    for (const [y, h, w, d, turn, x, colour] of pile) {
      const paint = hex(colour);
      m.at(all(move(x, y + h / 2, 0), turnY(turn)), () => {
        for (const side of [-1, 1]) m.at(move(0, side * (h / 2 - 0.006), 0), () => m.box(w, 0.012, d, 0.005, { part, paint, gloss: 0.35 }));
        // The spine faces out, with two pale bands.
        m.at(move(0, 0, d / 2 - 0.01), () => m.box(w, h, 0.022, 0.01, { part, paint, gloss: 0.35 }));
        m.box(w - 0.024, h - 0.016, d - 0.03, 0.002, { part, paint: leaf, gloss: 0 });
        m.unshadowed(() => {
          for (const k of [-0.36, 0.36]) m.at(move(w * k, 0, d / 2 + 0.0015), () => m.box(0.014, h * 0.86, 0.003, 0.001, { part, paint: brass, gloss: 0.8 }));
        });
      });
    }
    // Two arched halves, seen from the bottom of the page.
    const arch = Array.from({ length: 15 }, (_, i): Vec2 => {
      const s = i / 14;
      return [s * 0.31, 0.03 + 0.062 * Math.sin(Math.min(1, s * 1.5 + 0.08) * Math.PI * 0.62) * (1 - 0.5 * s * s)];
    });
    for (const side of [-1, 1]) {
      const half = arch.map(([x, y]): Vec2 => [x * side, y]);
      m.at(move(0, 0.335, 0), () => {
        m.plate([[0, 0.012], ...half, [0.31 * side, 0.012]], -0.2, 0.2, 0.004, { part, paint: leaf, gloss: 0 });
        m.at(move(side * 0.163, 0.006, 0), () => m.box(0.326, 0.012, 0.43, 0.005, { part, paint: hex("#7c2636"), gloss: 0.35 }));
      });
    }
    // The page that turns: a thin arched sheet standing on the spine.
    const sheet = Array.from({ length: 10 }, (_, i): Vec2 => [(i / 9) * 0.29, 0.05 * Math.sin((i / 9) * Math.PI)]);
    m.plate([...sheet, ...sheet.map(([x, y]): Vec2 => [x, y + 0.005]).reverse()], -0.19, 0.19, 0.001, { part: PART.page, paint: cream, gloss: 0 });
  }

  // Five stones. From one place, their shadows meet as Mount Gouraya.
  {
    const tones = ["#8d8a92", "#a08872", "#7c8796", "#9a7a68", "#878c84"].map(hex);
    DEPTHS.forEach((depth, i) => {
      const [r, g, b] = tones[i];
      const paint: Paint = ([x, y, z]) => {
        const vein = 0.86 + 0.14 * Math.sin(x * 21 + y * 34 + i * 2) * Math.sin(y * 13 - x * 17 + z * 40);
        return [r * vein, g * vein, b * vein];
      };
      m.plate(stoneShadow(i), depth - THICK, depth, 0.1, { part: PART.stones, paint, gloss: 0.1 }, paint, THICK * 0.8, cast);
    });
    // The fort stands on the summit's stone, the lighthouse on the cape's; both a little larger than life.
    const [fort, tower] = LANDMARKS.map((corners) => corners.map(([x, y]): Vec2 => [(x - MOUNTAIN.middle) * MOUNTAIN.wide, y * MOUNTAIN.tall]));
    m.plate(fort, DEPTHS[2] - THICK, DEPTHS[2] - THICK * 0.6, 0.004, { part: PART.stones, paint: hex("#c9a878"), gloss: 0.1 }, undefined, 0.004, cast);
    m.plate(tower, DEPTHS[4] - THICK, DEPTHS[4] - THICK * 0.6, 0.004, { part: PART.stones, paint: cream, gloss: 0.2 }, undefined, 0.004, cast);
  }

  // A small hoop and its ball.
  {
    const part = PART.hoop, red = hex("#c4492c");
    m.at(move(-0.1, 0.02, -0.2), () => m.box(0.4, 0.04, 0.26, 0.015, { part, paint: ink, gloss: 0.4 }));
    m.tube([[-0.1, 0.03, -0.2], [-0.1, 0.98, -0.2], [-0.1, 1.05, -0.13]], 0.017, { part, paint: steel, gloss: 0.8 }, 12);
    m.at(move(-0.1, 1.08, -0.11), () => {
      m.box(0.58, 0.4, 0.022, 0.008, { part, paint: cream, gloss: 0.4 });
      m.unshadowed(() => {
        const line = (x: number, y: number, w: number, h: number) =>
          m.at(move(x, y, 0.012), () => m.box(w, h, 0.004, 0.001, { part, paint: red, gloss: 0.3 }));
        line(0, 0.185, 0.56, 0.014); line(0, -0.185, 0.56, 0.014); line(-0.274, 0, 0.014, 0.38); line(0.274, 0, 0.014, 0.38);
        line(0, 0.05, 0.22, 0.012); line(0, -0.1, 0.22, 0.012); line(-0.105, -0.025, 0.012, 0.16); line(0.105, -0.025, 0.012, 0.16);
      });
    });
    const ring = 0.148, around = 28;
    m.tube(Array.from({ length: around }, (_, i): Vec3 => {
      const a = (i / around) * Math.PI * 2;
      return [RING[0] + Math.cos(a) * ring, RING[1], RING[2] + Math.sin(a) * ring];
    }), 0.01, { part, paint: hex("#e2602b"), gloss: 0.6 }, 8, true);
    m.at(move(-0.1, 0.92, -0.08), () => m.box(0.07, 0.03, 0.05, 0.006, { part, paint: hex("#e2602b"), gloss: 0.6 }));
    // The net: strands that lean one way and the other, narrowing as they fall.
    for (let i = 0; i < 10; i++) for (const lean of [-1, 1]) {
      m.tube(Array.from({ length: 5 }, (_, k): Vec3 => {
        const s = k / 4, a = ((i + lean * s) / 10) * Math.PI * 2, r = ring * (1 - 0.42 * s ** 0.8);
        return [RING[0] + Math.cos(a) * r, RING[1] - s * 0.2, RING[2] + Math.sin(a) * r];
      }), 0.0045, { part, paint: cream, kind: KIND.net, gloss: 0 }, 5, false, (k) => (k / 4) ** 1.5);
    }
    // The shader draws the seams, from the direction kept in the colour.
    m.sphere(BALL, { part: PART.ball, paint: ([x, y, z]) => [x / BALL, y / BALL, z / BALL], kind: KIND.ball, gloss: 0.25 }, 36);
  }

  // A clapperboard. The slanted stripes are inlaid.
  {
    const slate = hex("#26262e"), stripes = (part: number, y: number) => {
      for (let i = 0; i < 5; i++) {
        const x = 0.012 + i * 0.083;
        m.plate([[x, y - 0.024], [x + 0.04, y - 0.024], [x + 0.062, y + 0.024], [x + 0.022, y + 0.024]], 0.012, 0.0165, 0.001, { part, paint: cream, gloss: 0.3 });
      }
    };
    m.at(move(0, 0.145, 0), () => m.box(0.43, 0.29, 0.028, 0.008, { part: PART.clap, paint: slate, gloss: 0.3 }));
    m.at(move(0, 0.31, 0), () => m.box(0.43, 0.05, 0.032, 0.006, { part: PART.clap, paint: ink, gloss: 0.4 }));
    m.at(move(0.215, 0.027, 0), () => m.box(0.43, 0.05, 0.032, 0.006, { part: PART.arm, paint: ink, gloss: 0.4 }));
    m.tube([[0, 0.24, -0.015], [0, 0.028, -0.13]], 0.01, { part: PART.clap, paint: steel, gloss: 0.6 });
    m.unshadowed(() => {
      m.at(move(-0.215, 0, 0), () => stripes(PART.clap, 0.31));
      stripes(PART.arm, 0.027);
      const line = (x: number, y: number, w: number, h: number) =>
        m.at(move(x, y, 0.0145), () => m.box(w, h, 0.002, 0.0005, { part: PART.clap, paint: hex("#b9b2a4"), gloss: 0 }));
      line(0, 0.2, 0.37, 0.005); line(0, 0.115, 0.37, 0.005); line(-0.065, 0.155, 0.005, 0.08); line(0.065, 0.155, 0.005, 0.08);
      line(-0.1, 0.06, 0.13, 0.006); line(0.07, 0.06, 0.09, 0.006);
    });
    m.at(move(-0.2, 0.33, 0.018), () => m.at(turnX(Math.PI / 2), () => m.lathe([[0, 0.006], [0.014, 0.004], [0.016, 0]], { part: PART.clap, paint: brass, gloss: 0.9 }, 14)));
  }

  // A game controller on its stand, of no make in particular.
  {
    const part = PART.pad, shell = hex("#d9d3cb"), dark = hex("#2b2a33");
    m.plate(curve(mirrored([[0, -0.075], [0.075, -0.085], [0.125, -0.14], [0.185, -0.215], [0.235, -0.19], [0.24, -0.09], [0.225, 0.03], [0.185, 0.1], [0.1, 0.108], [0, 0.098]]), 4), -0.035, 0.035, 0.024, { part, paint: shell, gloss: 0.5 });
    for (const side of [-1, 1]) m.at(move(side * 0.15, 0.1, -0.012), () => m.box(0.1, 0.03, 0.05, 0.012, { part, paint: dark, gloss: 0.5 }));
    m.unshadowed(() => {
      for (const [w, h] of [[0.07, 0.024], [0.024, 0.07]]) m.at(move(-0.145, 0.035, 0.038), () => m.box(w, h, 0.014, 0.004, { part, paint: dark, gloss: 0.4 }));
      const tones = ["#e2602b", "#e0b23c", "#3f8f8a", "#b9476a"];
      [[0.145, 0.07], [0.18, 0.035], [0.145, 0], [0.11, 0.035]].forEach(([x, y], i) => {
        m.at(all(move(x, y, 0.035), turnX(Math.PI / 2)), () => m.lathe([[0, 0.012], [0.012, 0.011], [0.0155, 0.006], [0.0155, 0]], { part, paint: hex(tones[i]), kind: KIND.button + i, gloss: 0.6 }, 16));
      });
      m.at(move(0, 0.045, 0.036), () => m.box(0.075, 0.035, 0.004, 0.002, { part, paint: dark, gloss: 0.5 }));
    });
    for (const stick of [PART.stickL, PART.stickR]) {
      m.at(turnX(Math.PI / 2), () => m.lathe([[0, 0.034], [0.022, 0.038], [0.03, 0.034], [0.03, 0.024], [0.014, 0.018], [0.014, -0.01]], { part: stick, paint: dark, gloss: 0.4 }, 20));
    }
    // The stand leans with the controller but stands on the ledge.
    m.at(turnX(0.3), () => {
      m.tube([[0, -0.03, -0.045], [0, -0.285, -0.045]], 0.02, { part, paint: hex("#7d4a2a"), gloss: 0.3 }, 10);
      m.at(move(0, -0.288, -0.02), () => m.box(0.24, 0.024, 0.2, 0.01, { part, paint: hex("#7d4a2a"), gloss: 0.3 }));
    });
  }

  // A coach's board on an easel, with a play on it.
  {
    const part = PART.board, wood = hex("#9a6236");
    for (const side of [-1, 1]) m.tube([[side * 0.03, 0.93, -0.03], [side * 0.24, 0, 0.05]], 0.014, { part, paint: wood, gloss: 0.3 }, 10);
    m.tube([[0, 0.9, -0.04], [0, 0, -0.27]], 0.014, { part, paint: wood, gloss: 0.3 }, 10);
    m.at(all(move(0, 0.545, 0.035), turnX(-0.075)), () => {
      m.box(0.64, 0.46, 0.024, 0.008, { part, paint: wood, gloss: 0.3 });
      m.unshadowed(() => m.picture(0.595, 0.415, 0.0128, { part, paint: hex("#1f3d36"), kind: KIND.board, gloss: 0.05 }));
      m.at(move(0, -0.235, 0.025), () => m.box(0.5, 0.018, 0.05, 0.005, { part, paint: wood, gloss: 0.3 }));
    });
  }

  // The lamp: a brass foot, a stem as tall as the light is high, and the bulb.
  m.unshadowed(() => {
    m.lathe([[0, 0.022], [0.03, 0.021], [0.05, 0.014], [0.062, 0.008], [0.064, 0]], { part: PART.foot, paint: brass, gloss: 0.9 }, 32);
    m.lathe([[0.008, 1], [0.008, 0]], { part: PART.stem, paint: brass, gloss: 0.9 }, 12);
    m.at(move(0, -0.045, 0), () => m.lathe([[0.02, 0.024], [0.023, 0.018], [0.022, -0.004], [0.008, -0.014]], { part: PART.bulb, paint: brass, gloss: 0.9 }, 20));
    m.sphere(0.036, { part: PART.bulb, paint: hex("#fff0c9"), kind: KIND.glow }, 24);
  });

  return m.done();
}
