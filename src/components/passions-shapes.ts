/** Point clouds for "More than the stack": the photo, then five passions. Every particle belongs to all six. */
import { TAU, inside, lerp, random, type Vec3 } from "./reel-gl";

export type Shape = {
  /** xyz = place, w = which moving part it belongs to (see `part`). */
  place: Float32Array;
  /** rgb = color, w = a number the moving part needs. */
  paint: Float32Array;
};

/** Parts the vertex shader can move. Strings and buttons count up from their first number. */
export const part = { still: 0, voice: 1, ball: 2, net: 3, code: 4, caret: 5, page: 6, stick: 7, string: 10, button: 20 };

type Rgb = readonly [number, number, number];
const hex = (value: string): Rgb => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255) as unknown as Rgb;
const dim = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

// Evening light, from golden hour to lamplight.
const gold = hex("#ffc163"), ember = hex("#ff7433"), rust = hex("#c8401f"), rose = hex("#ff6f86");
const cream = hex("#ffe9cb"), dusk = hex("#9a86ff"), sea = hex("#56c4cf"), leaf = hex("#b9c95a");

function cloud(count: number, seed: number, dust: Rgb) {
  const place = new Float32Array(count * 4);
  const paint = new Float32Array(count * 4);
  const rnd = random(seed);
  let i = 0;
  const add = (p: Vec3, color: Rgb, kind = 0, extra = 0) => {
    if (i >= count) return;
    place.set([p[0], p[1], p[2], kind], i * 4);
    paint.set([color[0], color[1], color[2], extra], i * 4);
    i++;
  };
  const line = (a: Vec3, b: Vec3, n: number, color: Rgb, kind = 0) => {
    for (let k = 0; k < n; k++) add(lerp(a, b, (k + rnd() * 0.6) / n), color, kind);
  };
  /** A circle around `c`, in the plane of the two given axes. */
  const ring = (c: Vec3, r: number, n: number, color: Rgb, u = 0, v = 2, kind = 0) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU, p: Vec3 = [...c];
      p[u] += Math.cos(a) * r;
      p[v] += Math.sin(a) * r;
      add(p, color, kind);
    }
  };
  const ball = (c: Vec3, r: number, n: number, color: Rgb, kind = 0) => {
    for (let k = 0; k < n; k++) {
      const y = 1 - (2 * (k + 0.5)) / n, s = Math.sqrt(1 - y * y), a = k * 2.39996;
      add([c[0] + Math.cos(a) * s * r, c[1] + y * r, c[2] + Math.sin(a) * s * r], color, kind);
    }
  };
  const disc = (c: Vec3, r: number, n: number, color: Rgb, kind = 0) => {
    for (let k = 0; k < n; k++) {
      const q = Math.sqrt((k + 0.5) / n) * r, a = k * 2.39996;
      add([c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q, c[2]], color, kind);
    }
  };
  /** Whatever is left over drifts around the shape as dust. */
  const finish = (): Shape => {
    while (i < count) {
      const r = 2 + rnd() * 2.6, y = rnd() * 2 - 1, s = Math.sqrt(1 - y * y), a = rnd() * TAU;
      add([Math.cos(a) * s * r, y * r * 0.7, Math.sin(a) * s * r], dim(dust, 0.08 + rnd() * 0.2));
    }
    return { place, paint };
  };
  return { add, line, ring, ball, disc, finish, rnd, share: (k: number) => Math.round(count * k) };
}

/** Turns a few hand-placed points into a smooth closed outline, mirrored left to right. */
function outline(half: [number, number][], steps = 8) {
  const all = [...half, ...half.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])];
  const flat: number[] = [];
  const n = all.length;
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [all[(i + n - 1) % n], all[i], all[(i + 1) % n], all[(i + 2) % n]];
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      for (const q of [0, 1])
        flat.push(0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t));
    }
  }
  return flat;
}
const edge = (ring: number[], x: number, y: number) => {
  let best = Infinity;
  for (let i = 0; i < ring.length; i += 2) best = Math.min(best, (ring[i] - x) ** 2 + (ring[i + 1] - y) ** 2);
  return Math.sqrt(best);
};

/* ------------------------------------------------------------------ photo */

/** The About photo itself, 3 wide and 2 tall, so it can take the real picture's place. */
export function photo(count: number, picture: HTMLImageElement | null): Shape {
  const c = cloud(count, 1, ember);
  const w = 240, h = 160;
  let pixels: Uint8ClampedArray | null = null;
  if (picture?.complete && picture.naturalWidth) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx?.drawImage(picture, 0, 0, w, h);
    pixels = ctx?.getImageData(0, 0, w, h).data ?? null;
  }
  /** Well inside the cut-out: no glow around its outline, and none from the shadow under it. */
  const solid = (x: number, y: number) => !pixels || [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => {
    const i = x + dx, j = y + dy;
    return i >= 0 && j >= 0 && i < w && j < h && pixels[(j * w + i) * 4 + 3] > 230;
  });
  for (let k = 0, placed = 0; placed < count && k < count * 8; k++) {
    // An even scatter without visible rows.
    const u = (k * 0.7548776662) % 1, v = (k * 0.569840291) % 1;
    const x = Math.floor(u * w), y = Math.floor(v * h), at = (y * w + x) * 4;
    if (!solid(x, y)) continue;
    const color: Rgb = pixels ? [pixels[at] / 255, pixels[at + 1] / 255, pixels[at + 2] / 255] : dim(gold, 0.7 * (1 - v));
    const light = (color[0] + color[1] + color[2]) / 3;
    c.add([(u - 0.5) * 3, (0.5 - v) * 2, (light - 0.5) * 0.22], color);
    placed++;
  }
  return c.finish();
}

/* ------------------------------------------------------------------ music */

const LEAN = 0.42;
/** Guitar space to scene space: the neck leans left, leaving room for the microphone. */
const hold = ([x, y, z]: Vec3): Vec3 => {
  const Y = y + 0.05;
  return [x * Math.cos(LEAN) - Y * Math.sin(LEAN) - 0.3, x * Math.sin(LEAN) + Y * Math.cos(LEAN), z];
};
/** The way a plucked string swings. */
export const swing: Vec3 = [Math.cos(LEAN), Math.sin(LEAN), 0];
export const mic: Vec3 = [1.12, 0.42, 0.35];
export const strings = Array.from({ length: 6 }, (_, i): [Vec3, Vec3] => [
  hold([(i - 2.5) * 0.058, -1.1, 0.22]),
  hold([(i - 2.5) * 0.03, 1.32, 0.2]),
]);

function music(count: number) {
  const c = cloud(count, 2, gold);
  const n = c.share;
  const put = (p: Vec3, color: Rgb) => c.add(hold(p), color);
  const body = outline([[0, -1.6], [0.32, -1.57], [0.58, -1.4], [0.69, -1.1], [0.62, -0.82], [0.46, -0.6], [0.43, -0.45], [0.5, -0.24], [0.49, -0.04], [0.33, 0.08], [0, 0.1]]);
  const hole = -0.46;
  // Sunburst: gold in the middle, rust at the rim.
  for (let k = 0, want = n(0.3); k < want;) {
    const x = (c.rnd() - 0.5) * 1.5, y = c.rnd() * 1.75 - 1.63;
    if (!inside(body, x, y) || Math.hypot(x, y - hole) < 0.19) continue;
    const t = Math.min(1, edge(body, x, y) / 0.42);
    const grain = 0.8 + 0.2 * Math.sin(x * 70);
    const warm = lerp([...rust] as Vec3, [...gold] as Vec3, t);
    put([x, y, 0.15], dim(warm, (0.62 + 0.3 * t) * grain));
    k++;
  }
  const rim = body.length / 2;
  for (const [z, share, k] of [[0.15, 0.07, 1], [-0.15, 0.035, 0.55]] as const)
    for (let j = 0, m = n(share); j < m; j++) {
      const f = (j / m) * rim, a = Math.floor(f), b = (a + 1) % rim;
      put(lerp([body[a * 2], body[a * 2 + 1], z], [body[b * 2], body[b * 2 + 1], z], f - a), dim(gold, k));
    }
  for (let j = 0, m = n(0.06); j < m; j++) {
    const a = Math.floor(c.rnd() * rim);
    put([body[a * 2], body[a * 2 + 1], (c.rnd() - 0.5) * 0.3], dim(ember, 0.45));
  }
  for (const [r, k] of [[0.19, 1], [0.215, 0.6], [0.24, 0.9]])
    for (let j = 0, m = n(0.011); j < m; j++) put([Math.cos((j / m) * TAU) * r, hole + Math.sin((j / m) * TAU) * r, 0.155], dim(cream, k));
  const bar = (x: number, y: number, z: number, w: number, h: number, m: number, color: Rgb) => {
    for (let j = 0; j < m; j++) put([x + (c.rnd() - 0.5) * w, y + (c.rnd() - 0.5) * h, z], color);
  };
  bar(0, -1.1, 0.2, 0.5, 0.06, n(0.014), ember);
  // Neck, frets, dots and head.
  bar(0, 0.5, 0.17, 0.19, 1.64, n(0.045), dim(rust, 0.55));
  for (const x of [-0.1, 0.1]) for (let j = 0, m = n(0.014); j < m; j++) put([x, -0.3 + (j / m) * 1.62, 0.17], dim(gold, 0.8));
  for (let f = 1; f <= 14; f++) {
    const y = 1.32 - 1.9 * (1 - 2 ** (-f / 12));
    bar(0, y, 0.18, 0.2, 0.004, n(0.0032), dim(cream, 0.7));
    if ([3, 5, 7, 9, 12].includes(f)) c.ball(hold([0, y + 0.045, 0.18]), 0.014, 12, cream);
  }
  bar(0, 1.32, 0.19, 0.2, 0.015, n(0.006), cream);
  bar(0, 1.54, 0.15, 0.27, 0.42, n(0.03), dim(ember, 0.7));
  for (const side of [-1, 1]) {
    for (let j = 0, m = n(0.007); j < m; j++) put([side * 0.14, 1.33 + (j / m) * 0.42, 0.15], gold);
    for (const y of [1.42, 1.54, 1.66]) c.ball(hold([side * 0.21, y, 0.13]), 0.035, 34, cream);
  }
  strings.forEach(([a, b], i) => {
    for (let k = 0, m = n(0.013); k < m; k++) {
      const f = k / m;
      c.add(lerp(a, b, f), dim(cream, 0.85), part.string + i, f);
    }
  });
  // Microphone and stand.
  for (let k = 0, m = n(0.05); k < m; k++) {
    const y = 1 - (2 * (k + 0.5)) / m, s = Math.sqrt(1 - y * y), a = k * 2.39996;
    const mesh = Math.abs(Math.sin(a * 9)) > 0.75 || Math.abs(Math.sin(y * 16)) > 0.8;
    c.add([mic[0] + Math.cos(a) * s * 0.17, mic[1] + y * 0.19, mic[2] + Math.sin(a) * s * 0.17], dim(cream, mesh ? 0.95 : 0.3));
  }
  c.ring([mic[0], mic[1] - 0.05, mic[2]], 0.18, n(0.009), rose);
  const tip = (f: number, r: number, a: number): Vec3 => [mic[0] + 0.05 * f + Math.cos(a) * r, mic[1] - 0.17 - 0.52 * f, mic[2] + Math.sin(a) * r];
  for (let k = 0, m = n(0.03); k < m; k++) {
    const f = c.rnd();
    c.add(tip(f, 0.085 - 0.03 * f, c.rnd() * TAU), dim(dusk, 0.6));
  }
  c.line([mic[0] + 0.03, mic[1] - 0.5, mic[2]], [mic[0] + 0.03, -1.6, mic[2]], n(0.016), dim(cream, 0.6));
  c.ring([mic[0] + 0.03, -1.6, mic[2]], 0.34, n(0.012), dim(cream, 0.6));
  // The voice leaves the microphone in arcs.
  for (let k = 0, m = n(0.12); k < m; k++) {
    const a = 1.5 + (c.rnd() - 0.5) * 2.1, tilt = (c.rnd() - 0.5) * 0.35;
    c.add([Math.cos(a), Math.sin(a), tilt], lerp([...rose] as Vec3, [...gold] as Vec3, c.rnd() * 0.5), part.voice, Math.floor(c.rnd() * 5) / 5 + c.rnd() * 0.012);
  }
  return c.finish();
}

/* ------------------------------------------------------------- basketball */

export const FLOOR = -1.5;
export const BALL = 0.31;
export const rim: Vec3 = [0.62, 0.62, -0.35];
const RIM = 0.42;

function court(count: number) {
  const c = cloud(count, 3, ember);
  const n = c.share;
  // Painted seams stay dark, the way they do on a real ball.
  for (let k = 0, m = n(0.3); k < m; k++) {
    const y = 1 - (2 * (k + 0.5)) / m, s = Math.sqrt(1 - y * y), a = k * 2.39996;
    const x = Math.cos(a) * s, z = Math.sin(a) * s;
    const seam = Math.min(Math.abs(x), Math.abs(y), Math.abs(Math.hypot(x - 1.18 * Math.sign(x), y) - 0.72));
    c.add([x * BALL, y * BALL, z * BALL], seam < 0.045 ? dim(rust, 0.06) : dim(ember, 0.5 + 0.35 * c.rnd()), part.ball);
  }
  for (const r of [RIM, RIM + 0.018]) c.ring(rim, r, n(0.022), ember);
  // Net: two families of cords crossing on a narrowing tube.
  for (let k = 0, m = n(0.14); k < m; k++) {
    const cord = k % 24, f = c.rnd();
    const a = ((cord % 12) / 12) * TAU + (cord < 12 ? 1 : -1) * f * 1.5;
    const r = RIM * (1 - 0.45 * Math.sqrt(f));
    c.add([rim[0] + Math.cos(a) * r, rim[1] - f * 0.62, rim[2] + Math.sin(a) * r], dim(cream, 0.75), part.net, f);
  }
  // Backboard, its square, the arm and the post.
  const z = rim[2] - RIM - 0.14;
  const frame = (x: number, y: number, w: number, h: number, m: number, color: Rgb) => {
    const s = m / (2 * (w + h));
    c.line([x - w / 2, y, z], [x + w / 2, y, z], Math.round(s * w), color);
    c.line([x - w / 2, y + h, z], [x + w / 2, y + h, z], Math.round(s * w), color);
    c.line([x - w / 2, y, z], [x - w / 2, y + h, z], Math.round(s * h), color);
    c.line([x + w / 2, y, z], [x + w / 2, y + h, z], Math.round(s * h), color);
  };
  frame(rim[0], 0.5, 1.9, 1.15, n(0.06), cream);
  frame(rim[0], 0.52, 1.86, 1.11, n(0.04), dim(cream, 0.6));
  frame(rim[0], 0.72, 0.62, 0.46, n(0.03), gold);
  for (let k = 0, m = n(0.05); k < m; k++) c.add([rim[0] + (c.rnd() - 0.5) * 1.88, 0.5 + c.rnd() * 1.13, z], dim(gold, 0.22));
  c.line([rim[0], rim[1], z], [rim[0], rim[1], rim[2] - RIM], n(0.008), ember);
  for (const x of [-0.07, 0.07]) {
    c.line([rim[0] + x, 0.8, z], [rim[0] + x, 0.35, z - 0.7], n(0.01), dim(gold, 0.6));
    c.line([rim[0] + x, 0.35, z - 0.7], [rim[0] + x, FLOOR, z - 0.7], n(0.022), dim(gold, 0.6));
  }
  // Court: the key, its arc and a little texture.
  const left = rim[0] - 0.85, right = rim[0] + 0.85, near = 1.15;
  c.line([left, FLOOR, z], [left, FLOOR, near], n(0.02), dim(cream, 0.7));
  c.line([right, FLOOR, z], [right, FLOOR, near], n(0.02), dim(cream, 0.7));
  c.line([left, FLOOR, near], [right, FLOOR, near], n(0.02), dim(cream, 0.7));
  c.line([-2.4, FLOOR, z], [2.6, FLOOR, z], n(0.03), dim(cream, 0.5));
  c.ring([rim[0], FLOOR, near], 0.85, n(0.035), dim(cream, 0.55));
  for (let k = 0, m = n(0.07); k < m; k++) c.add([-2.4 + c.rnd() * 5, FLOOR, z + c.rnd() * 3.4], dim(rust, 0.3));
  return c.finish();
}

/* ----------------------------------------------------------------- gaming */

const PAD = 0.82, CROSS = -0.82;
/** Four action buttons, then the four arms of the cross. */
export const buttons: Vec3[] = [
  [PAD, -0.05, 0.3], [PAD + 0.2, 0.15, 0.3], [PAD - 0.2, 0.15, 0.3], [PAD, 0.35, 0.3],
  [CROSS, -0.03, 0.3], [CROSS + 0.18, 0.15, 0.3], [CROSS - 0.18, 0.15, 0.3], [CROSS, 0.33, 0.3],
];
const sticks: Vec3[] = [[-0.4, -0.22, 0.28], [0.4, -0.22, 0.28]];

function gamepad(count: number) {
  const c = cloud(count, 4, dusk);
  const n = c.share;
  const shell = outline([[0, 0.5], [0.38, 0.52], [0.72, 0.64], [1.1, 0.56], [1.36, 0.16], [1.52, -0.45], [1.46, -0.92], [1.2, -0.98], [0.94, -0.66], [0.68, -0.44], [0.34, -0.42], [0, -0.42]]);
  const free = (x: number, y: number) =>
    sticks.every((s) => Math.hypot(x - s[0], y - s[1]) > 0.21) && buttons.every((b) => Math.hypot(x - b[0], y - b[1]) > 0.105);
  for (let k = 0, want = n(0.42); k < want;) {
    const x = (c.rnd() - 0.5) * 3.2, y = c.rnd() * 1.7 - 1.02;
    if (!inside(shell, x, y)) continue;
    const e = Math.min(1, edge(shell, x, y) / 0.3), dome = 0.26 * Math.sqrt(1 - (1 - e) ** 2);
    const front = k % 4 > 0;
    if (front && !free(x, y)) continue;
    const warm = lerp([...dusk] as Vec3, [...rose] as Vec3, Math.max(0, Math.min(1, 0.5 - y * 0.75)));
    c.add([x, y, front ? dome : -dome], dim(warm, front ? 0.5 + 0.4 * (1 - e) : 0.2));
    k++;
  }
  for (let j = 0, m = n(0.07), all = shell.length / 2; j < m; j++) {
    const f = (j / m) * all, a = Math.floor(f), b = (a + 1) % all;
    c.add(lerp([shell[a * 2], shell[a * 2 + 1], 0], [shell[b * 2], shell[b * 2 + 1], 0], f - a), dim(cream, 0.85));
  }
  [leaf, rose, sea, gold].forEach((color, k) => {
    c.disc(buttons[k], 0.075, n(0.013), color, part.button + k);
    c.ring([buttons[k][0], buttons[k][1], 0.27], 0.1, n(0.006), dim(color, 0.6), 0, 1);
  });
  for (let k = 4; k < 8; k++) {
    const [x, y, z] = buttons[k];
    for (let j = 0, m = n(0.012); j < m; j++)
      c.add([x + (c.rnd() - 0.5) * 0.15, y + (c.rnd() - 0.5) * 0.15, z], cream, part.button + k);
  }
  sticks.forEach(([x, y, z], k) => {
    c.ring([x, y, z - 0.03], 0.2, n(0.013), dim(dusk, 0.9), 0, 1);
    c.disc([x, y, z + 0.09], 0.135, n(0.022), dim(dusk, 0.55), part.stick + k);
    for (const r of [0.14, 0.15]) c.ring([x, y, z + 0.1], r, n(0.011), cream, 0, 1, part.stick + k);
  });
  // Light bar and menu buttons.
  for (let k = 0, m = n(0.03); k < m; k++) c.add([(c.rnd() - 0.5) * 0.5, 0.2 + c.rnd() * 0.17, 0.27], lerp([...sea] as Vec3, [...dusk] as Vec3, c.rnd()));
  for (const x of [-0.38, 0.38]) c.disc([x, 0.32, 0.27], 0.035, n(0.004), cream);
  return c.finish();
}

/* ----------------------------------------------------------------- coding */

const plain = cream, word = rose, call = gold, name = sea;
const source: [string, Rgb][][] = [
  [["function ", word], ["offClock", call], ["() {", plain]],
  [["  play", call], ["(", plain], ["guitar", name], [");", plain]],
  [["  shoot", call], ["(", plain], ["hoops", name], [");", plain]],
  [["  read", call], ["(", plain], ["book", name], [");", plain]],
  [["  return ", word], ["code", name], [";", plain]],
  [["}", plain]],
];
const WIDE = 0.128, TALL = 0.25;
const letters = source.flatMap((row, y) => {
  let x = 0;
  return row.flatMap(([text, color]) => [...text].map((letter) => ({ letter, color, at: [-1.38 + x++ * WIDE, 1.02 - y * TALL, 0] as Vec3 })));
}).filter((l) => l.letter !== " ");
/** Where the caret stands after each typed letter. */
export const caret: Vec3[] = [letters[0].at, ...letters.map(({ at }): Vec3 => [at[0] + WIDE, at[1], at[2]])];

function laptop(count: number) {
  const c = cloud(count, 5, sea);
  const n = c.share;
  const small = document.createElement("canvas");
  small.width = 40;
  small.height = 64;
  const ctx = small.getContext("2d", { willReadFrequently: true });
  const seen = new Map<string, number[]>();
  const ink = (letter: string) => {
    if (!seen.has(letter) && ctx) {
      ctx.clearRect(0, 0, 40, 64);
      ctx.font = "600 60px Consolas, Menlo, 'DejaVu Sans Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(letter, 20, 32, 40);
      const data = ctx.getImageData(0, 0, 40, 64).data, on: number[] = [];
      for (let k = 0; k < 40 * 64; k++) if (data[k * 4 + 3] > 128) on.push(k);
      seen.set(letter, on);
    }
    return seen.get(letter) ?? [];
  };
  const total = letters.reduce((sum, l) => sum + ink(l.letter).length, 0) || 1;
  letters.forEach(({ letter, color, at }, i) => {
    const on = ink(letter), m = Math.round((on.length / total) * n(0.56));
    for (let k = 0; k < m; k++) {
      const p = on[Math.floor(((k + c.rnd()) / m) * on.length)];
      c.add([at[0] + ((p % 40) + c.rnd()) / 40 * WIDE, at[1] + (0.5 - (Math.floor(p / 40) + c.rnd()) / 64) * 0.205, 0.02], color, part.code, (i + 1) / letters.length);
    }
  });
  for (let k = 0, m = n(0.012); k < m; k++) c.add([0.02 + c.rnd() * 0.025, (c.rnd() - 0.5) * 0.19, 0.02], gold, part.caret);
  // Screen, hinge and keyboard.
  const frame = (x: number, y: number, w: number, h: number, m: number, color: Rgb) => {
    const s = m / (2 * (w + h));
    for (const yy of [y, y + h]) c.line([x, yy, 0], [x + w, yy, 0], Math.round(s * w), color);
    for (const xx of [x, x + w]) c.line([xx, y, 0], [xx, y + h, 0], Math.round(s * h), color);
  };
  frame(-1.6, -0.78, 3.2, 2.12, n(0.07), sea);
  frame(-1.52, -0.7, 3.04, 1.96, n(0.03), dim(sea, 0.45));
  for (let k = 0, m = n(0.03); k < m; k++) c.add([-1.52 + c.rnd() * 3.04, -0.7 + c.rnd() * 1.96, -0.03], dim(sea, 0.14));
  const deck = (x: number, z: number): Vec3 => [x, -0.86 - z * 0.09, z];
  for (const [a, b] of [[deck(-1.6, 0.08), deck(1.6, 0.08)], [deck(1.6, 0.08), deck(1.72, 1.7)], [deck(1.72, 1.7), deck(-1.72, 1.7)], [deck(-1.72, 1.7), deck(-1.6, 0.08)]])
    c.line(a, b, n(0.014), sea);
  for (let row = 0; row < 4; row++)
    for (let k = 0; k < 11; k++) {
      const x = -1.38 + k * 0.25, z = 0.3 + row * 0.22;
      const group = Math.min(3, Math.floor(k / 2.75)) + (row > 1 ? 4 : 0);
      for (let j = 0, m = n(0.0028); j < m; j++)
        c.add(deck(x + c.rnd() * 0.19, z + c.rnd() * 0.14), dim(dusk, 0.8), part.button + group);
    }
  c.line(deck(-0.35, 1.22), deck(0.35, 1.22), n(0.006), dim(sea, 0.6));
  c.line(deck(-0.35, 1.6), deck(0.35, 1.6), n(0.006), dim(sea, 0.6));
  return c.finish();
}

/* ------------------------------------------------------------------ books */

const LEAF = 1.42, DEEP = 1.9;
/** The gentle hump of an open page, from the spine (0) to its edge (1). */
const hump = (u: number) => 0.27 * Math.sin(Math.PI * Math.pow(u, 0.55)) * (1 - 0.35 * u) + 0.03;

function library(count: number) {
  const c = cloud(count, 6, gold);
  const n = c.share;
  const up = -0.05;
  const text = (side: number, m: number, kind: number, k: number) => {
    for (let j = 0; j < m; j++) {
      const row = Math.floor(c.rnd() * 13), end = row % 5 === 4 ? 0.5 : 0.86;
      const u = 0.14 + c.rnd() * (end - 0.14);
      // Gaps between words.
      if (Math.sin(u * 47 + row * 5.1) > 0.82) continue;
      c.add([side * u * LEAF, up + hump(u) + 0.008, -0.76 + row * 0.125 + (c.rnd() - 0.5) * 0.02], dim(gold, k), kind, u);
    }
  };
  const sheet = (side: number, m: number, kind: number, k: number) => {
    for (let j = 0; j < m; j++) {
      const u = c.rnd();
      c.add([side * u * LEAF, up + hump(u), (c.rnd() - 0.5) * DEEP], dim(cream, k), kind, u);
    }
    for (let j = 0, q = Math.round(m * 0.28); j < q; j++) {
      const u = j / q;
      for (const z of [-DEEP / 2, DEEP / 2]) c.add([side * u * LEAF, up + hump(u), z], dim(cream, 0.9), kind, u);
      c.add([side * LEAF, up + hump(1), (u - 0.5) * DEEP], dim(cream, 0.9), kind, 1);
    }
  };
  for (const side of [-1, 1]) {
    sheet(side, n(0.085), 0, 0.42);
    text(side, n(0.085), 0, 0.85);
    // The block of pages underneath, then the cover.
    for (let layer = 1; layer < 5; layer++)
      for (let j = 0, m = n(0.008); j < m; j++) {
        const u = j / m;
        c.add([side * u * (LEAF + layer * 0.012), up + hump(u) * (1 - layer * 0.12) - layer * 0.03, DEEP / 2], dim(cream, 0.5));
      }
    c.line([0, up - 0.16, DEEP / 2 + 0.05], [side * (LEAF + 0.1), up - 0.16, DEEP / 2 + 0.05], n(0.012), rust);
    c.line([0, up - 0.16, -DEEP / 2 - 0.05], [side * (LEAF + 0.1), up - 0.16, -DEEP / 2 - 0.05], n(0.006), dim(rust, 0.4));
    c.line([side * (LEAF + 0.1), up - 0.16, -DEEP / 2 - 0.05], [side * (LEAF + 0.1), up - 0.16, DEEP / 2 + 0.05], n(0.014), rust);
  }
  sheet(1, n(0.05), part.page, 0.3);
  text(1, n(0.08), part.page, 0.95);
  // The pile it rests on.
  const pile: [number, number, number, Rgb][] = [[-0.42, 1.25, 0.05, sea], [-0.78, 1.42, -0.09, ember], [-1.12, 1.3, 0.13, leaf]];
  for (const [y, half, turn, color] of pile) {
    const at = (x: number, h: number, z: number): Vec3 => [x * Math.cos(turn) + z * Math.sin(turn), y + h, z * Math.cos(turn) - x * Math.sin(turn)];
    for (const h of [0, 0.27]) {
      c.line(at(-half, h, 0.85), at(half, h, 0.85), n(0.011), color);
      // Only the near ends of the sides: the far edges would show through the page.
      for (const x of [-half, half]) c.line(at(x, h, 0.3), at(x, h, 0.85), n(0.003), dim(color, 0.6));
    }
    for (let j = 0, m = n(0.045); j < m; j++) c.add(at((c.rnd() * 2 - 1) * half, c.rnd() * 0.27, 0.85), dim(color, 0.65));
    // A title on the spine.
    for (let j = 0, m = n(0.008); j < m; j++) c.add(at(-0.35 + c.rnd() * 0.7, 0.11 + c.rnd() * 0.05, 0.86), cream);
    for (const x of [-half + 0.14, half - 0.14]) c.line(at(x, 0, 0.86), at(x, 0.27, 0.86), n(0.003), cream);
  }
  return c.finish();
}

/** The five passions, in order. The photo comes before them. */
export const passions = [music, court, gamepad, laptop, library];
