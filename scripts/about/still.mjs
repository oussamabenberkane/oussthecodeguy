// Draws the still pictures of the About section's lamplight scene, shown until
// WebGL is ready and wherever it isn't available:
//
//     node scripts/about/still.mjs                 writes public/about/ledge-*.webp
//     node scripts/about/still.mjs only narrow-rtl writes one of them
//     node scripts/about/still.mjs out.png wide [thing] [age]    one test picture, on the section's colour
//
// The geometry is the scene's own (src/components/lamplight-shapes.ts), and the
// light follows the shaders in lamplight-scene.ts. Change them together, then run
// this again and raise the number in the file names, or browsers keep the old ones.

import { existsSync, mkdirSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

// Next's imports leave out the extension; Node wants it.
registerHooks({
  resolve(name, context, next) {
    if (name.startsWith(".") && context.parentURL) {
      const file = new URL(`${name}.ts`, context.parentURL);
      if (existsSync(fileURLToPath(file))) return next(file.href, context);
    }
    return next(name, context);
  },
});
const { BEJAIA, EYE, LAMP_Z, LEDGE, RESTED, THINGS, lampFor, stage } = await import("../../src/components/lamplight-plan.ts");
const { FLOATS, KIND, buildThings, pose } = await import("../../src/components/lamplight-shapes.ts");

const VERSION = 1;
const BULB = 0.022;

const things = buildThings();
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const fract = (v) => v - Math.floor(v);
const hash = (x, y) => fract(Math.sin(x * 41.3 + y * 289.1) * 43758.5453);
const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

const LIGHT = [1.5, 0.99, 0.57];

function shade(albedo, p, n, gloss, lamp, seen = 1, boost = 0) {
  const d = [lamp[0] - p[0], lamp[1] - p[1], LAMP_Z - p[2]];
  const far = Math.hypot(...d) || 1, l = d.map((v) => v / far);
  const e = [EYE[0] - p[0], EYE[1] - p[1], EYE[2] - p[2]], el = Math.hypot(...e), v = e.map((c) => c / el);
  if (n[0] * v[0] + n[1] * v[1] + n[2] * v[2] < 0) n = n.map((c) => -c);
  const facing = n[0] * l[0] + n[1] * l[1] + n[2] * l[2];
  const fall = 1 / (0.45 + far * far * 0.55);
  const lit = (boost ? boost * Math.sqrt(Math.max(facing, 0)) : Math.max(0, (facing + 0.15) / 1.15)) * fall * seen;
  const h = l.map((c, i) => c + v[i]), hl = Math.hypot(...h);
  const shine = Math.max(0, (n[0] * h[0] + n[1] * h[1] + n[2] * h[2]) / hl) ** mix(12, 70, gloss) * gloss * 0.8 * fall * seen;
  const up = 0.55 + 0.45 * n[1], sky = Math.max(0, n[0] * -0.4 + n[1] * 0.7 + n[2] * 0.6) * 0.55;
  return albedo.map((c, i) => c * ([0.15, 0.085, 0.095][i] * up + [0.16, 0.13, 0.24][i] * sky + LIGHT[i] * lit) + LIGHT[i] * shine);
}
const finish = (c) => c.map((v) => (1 - Math.exp(-1.35 * v)) ** (1 / 2.2));

function code(u, v, typed) {
  const rows = 9, r = Math.floor((1 - v) * rows), y = fract((1 - v) * rows);
  const back = [0.012, 0.02, 0.045];
  const inset = 0.06 + 0.07 * [0, 1, 2, 2, 1, 1, 2, 1, 0][r], long = 0.22 + 0.5 * hash(r, 3);
  const done = clamp(typed * rows - r) * long;
  const x = u - inset;
  if (x > done && x < done + 0.016 && y > 0.22 && y < 0.78 && done > 0 && (typed * rows - r < 1 || r === rows - 1)) return [0.5, 0.9, 0.12];
  if (x < 0 || x > done || y < 0.32 || y > 0.68) return back;
  const word = Math.floor(x * 11 + hash(r, 7) * 3), gap = fract(x * 11 + hash(r, 7) * 3);
  if (gap > 0.86) return back;
  return [[0.6, 0.62, 0.7], [0.75, 0.28, 0.12], [0.16, 0.5, 0.55], [0.72, 0.5, 0.16]][Math.floor(hash(word, r) * 4)];
}

const route = (x) => 0.34 + 0.2 * Math.sin((x - 0.16) * 7.2) + (x - 0.16) * 0.38;
function chalk(u, v, drawn) {
  const x = u * 1.434, ring = (cx, cy) => Math.abs(Math.hypot(x - cx, v - cy) - 0.062);
  const cross = (cx, cy) => {
    const a = (x - cx + v - cy) * 0.7071, b = (x - cx - v + cy) * 0.7071;
    return Math.max(Math.min(Math.abs(a), Math.abs(b)), Math.max(Math.abs(a), Math.abs(b)) - 0.07);
  };
  let d = Math.min(ring(0.16, 0.24), ring(0.5, 0.2), cross(0.44, 0.76), cross(0.86, 0.36));
  const end = mix(0.24, 1.12, drawn);
  if (drawn > 0 && x > 0.24 && x < end) d = Math.min(d, Math.abs(v - route(x)) / Math.hypot(1, 1.44 * Math.cos((x - 0.16) * 7.2) + 0.38));
  if (drawn > 0) {
    const ex = x - end, ey = v - route(end), s = Math.hypot(1, 1.44 * Math.cos((end - 0.16) * 7.2) + 0.38);
    const cx = 1 / s, cy = (1.44 * Math.cos((end - 0.16) * 7.2) + 0.38) / s;
    const along = ex * cx + ey * cy, across = Math.abs(ey * cx - ex * cy);
    d = Math.min(d, Math.max(Math.abs(across + along * 0.8) * 0.78, -along - 0.08, along));
  }
  return step(0.017, 0.007, d);
}

/** Runs `put` for every pixel of a triangle, with its three weights. */
function fill(a, b, c, width, height, put) {
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (Math.abs(area) < 1e-9) return;
  const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5)), x1 = Math.min(width - 1, Math.floor(Math.max(a[0], b[0], c[0]) - 0.5));
  const y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5)), y1 = Math.min(height - 1, Math.floor(Math.max(a[1], b[1], c[1]) - 0.5));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px = x + 0.5, py = y + 0.5;
    const u = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
    const v = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
    if (u >= 0 && v >= 0 && u + v <= 1) put(y * width + x, u, v, 1 - u - v);
  }
}

function draw({ width, tall, fine, samples = 48, rtl = false, thing = BEJAIA, age = RESTED, at }) {
  const on = stage(width, rtl, width < 760), lamp = at ?? lampFor(on, thing);
  const ages = THINGS.map((_, i) => (i === thing ? age : RESTED));
  const now = pose(on, lamp, ages);
  const unit = on.unit * fine, W = width * fine, H = Math.round((tall + LEDGE.overhang) * unit), line = tall * unit;

  // Every vertex in its place on the ledge.
  const count = things.vertices.length / FLOATS, world = new Float32Array(count * 6), source = things.vertices;
  for (let i = 0; i < count; i++) {
    const o = i * FLOATS, m = now.parts.subarray(source[o + 13] * 16), kind = source[o + 9];
    let [x, y, z] = source.subarray(o, o + 3);
    if (kind >= KIND.string && kind < KIND.net) x += now.strings[kind - KIND.string] * source[o + 11];
    if (kind === KIND.net) x += now.net * source[o + 11];
    for (let r = 0; r < 3; r++) {
      world[i * 6 + r] = m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r];
      world[i * 6 + 3 + r] = m[r] * source[o + 3] + m[4 + r] * source[o + 4] + m[8 + r] * source[o + 5];
    }
  }

  // Shadows on the wall's plane, seen from many points of the bulb.
  const sw = width, low = 0.7, sh = Math.round((tall + low) * on.unit), shadow = new Float32Array(sw * sh), mark = new Uint8Array(sw * sh), flat = new Array(count);
  const stamp = (p) => { mark[p] = 1; };
  for (let s = 0; s < samples; s++) {
    const r = Math.sqrt((s + 0.5) / samples) * BULB, a = s * 2.39996, lx = lamp[0] + Math.cos(a) * r, ly = lamp[1] + Math.sin(a) * r;
    const jx = fract(s * 0.618) - 0.5, jy = (s + 0.5) / samples - 0.5;
    mark.fill(0);
    for (let i = 0; i < count; i++) {
      const v = i * 6, grow = LAMP_Z / Math.max(0.02, LAMP_Z - world[v + 2]);
      flat[i] = [(lx + (world[v] - lx) * grow + on.half) * on.unit + jx, (tall - ly - (world[v + 1] - ly) * grow) * on.unit + jy];
    }
    for (let i = 0; i < things.casting; i += 3) {
      fill(flat[things.indices[i]], flat[things.indices[i + 1]], flat[things.indices[i + 2]], sw, sh, stamp);
    }
    for (let p = 0; p < shadow.length; p++) shadow[p] += mark[p] / samples;
  }
  const covered = (x, y) => {
    const fx = clamp((x + on.half) * on.unit - 0.5, 0, sw - 1.001), fy = (tall - y) * on.unit - 0.5;
    if (fy < 0 || fy >= sh - 1) return 0;
    const ix = Math.floor(fx), iy = Math.floor(fy), k = iy * sw + ix, tx = fx - ix, ty = fy - iy;
    return mix(mix(shadow[k], shadow[k + 1], tx), mix(shadow[k + sw], shadow[k + sw + 1], tx), ty);
  };

  const out = new Float32Array(W * H * 4); // colour times alpha, then alpha
  const depth = new Float32Array(W * H).fill(-1e9);
  const paint = (p, colour) => out.set([...finish(colour), 1], p * 4);
  const onWall = (x, y, z) => { const k = EYE[2] / (EYE[2] - z); return [EYE[0] + (x - EYE[0]) * k, EYE[1] + (y - EYE[1]) * k]; };

  const wood = linear("#6b3d26"), front = onWall(0, 0, LEDGE.depth)[1], under = onWall(0, -LEDGE.edge, LEDGE.depth)[1];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x, wx = (x + 0.5) / unit - on.half, wy = (line - y - 0.5) / unit;
    if (wy >= 0) {
      const far = Math.hypot(wx - lamp[0], wy - lamp[1]) / (on.half * 0.78), glow = Math.exp(-far * far), dark = covered(wx, wy);
      const a = 0.4 * glow * (1 - dark), b = 0.66 * Math.sqrt(glow) * dark;
      out.set([1 * a + 0.05 * b, 0.55 * a + 0.018 * b, 0.42 * a + 0.03 * b, a + b], p * 4);
    } else if (wy >= front) {
      // Back from the wall's plane to the ledge's top.
      const z = EYE[2] * (wy / (wy - EYE[1])), wide = EYE[0] + (wx - EYE[0]) * ((EYE[2] - z) / EYE[2]);
      const grow = LAMP_Z / (LAMP_Z - z), dark = z < LAMP_Z - 0.03 ? covered(lamp[0] + (wide - lamp[0]) * grow, lamp[1] - lamp[1] * grow) : 0;
      let rest = 1;
      on.spots.forEach((spot, i) => {
        if (i === BEJAIA) return;
        const dx = (wide - spot.x) / (0.34 * on.size), dz = (z - spot.z) / (0.24 * on.size);
        rest *= 1 - 0.45 * Math.exp(-(dx * dx + dz * dz) * 1.6);
      });
      const grain = 0.88 + 0.12 * Math.sin(z * 55 + Math.sin(wide * 2.3) * 2.5 + Math.sin(wide * 0.7) * 5);
      paint(p, shade(wood.map((c) => c * grain * rest), [wide, 0, z], [0, 1, 0], 0.25, lamp, 1 - dark, 0.75));
      depth[p] = z - 0.004;
    } else if (wy >= under) {
      const wide = wx * ((EYE[2] - LEDGE.depth) / EYE[2]), t = (wy - under) / (front - under);
      const c = finish(shade(wood.map((v) => v * (0.7 + 0.3 * t)), [wide, -0.05, LEDGE.depth], [0, 0, 1], 0.1, lamp, 0));
      const edge = step(0.93, 1, t) * 0.12;
      out.set([...c.map((v) => v + edge), 1], p * 4);
      depth[p] = LEDGE.depth;
    }
  }

  for (let i = 0; i < things.indices.length; i += 3) {
    const v = [0, 1, 2].map((k) => things.indices[i + k]);
    const at = v.map((k) => {
      const [x, y] = onWall(world[k * 6], world[k * 6 + 1], world[k * 6 + 2]);
      return [(x + on.half) * unit, line - y * unit];
    });
    const info = v.map((k) => source.subarray(k * FLOATS, k * FLOATS + FLOATS)), kind = info[0][9];
    fill(...at, W, H, (p, a, b, c) => {
      const w = [a, b, c];
      const mixed = (get) => get(0) * w[0] + get(1) * w[1] + get(2) * w[2];
      const z = mixed((k) => world[v[k] * 6 + 2]);
      if (z <= depth[p]) return;
      depth[p] = z;
      const at = [0, 1, 2].map((r) => (r === 2 ? z : mixed((k) => world[v[k] * 6 + r])));
      let n = [3, 4, 5].map((r) => mixed((k) => world[v[k] * 6 + r]));
      const long = Math.hypot(...n) || 1;
      n = n.map((c) => c / long);
      let colour = [6, 7, 8].map((r) => mixed((k) => info[k][r]));
      const s = mixed((k) => info[k][11]), t = mixed((k) => info[k][12]);
      if (kind === KIND.glow) return out.set([1, 0.93, 0.76, 1], p * 4);
      if (kind === KIND.screen) return paint(p, code(s, t, now.typed).map((c) => c * 1.5));
      if (kind === KIND.board) { const c = chalk(s, t, now.drawn); colour = colour.map((v, k) => mix(v, [0.8, 0.76, 0.64][k], c)); }
      if (kind === KIND.wood) colour = colour.map((c) => c * (0.86 + 0.14 * Math.sin(at[1] * 160 + Math.sin(at[0] * 9))));
      if (kind === KIND.ball) {
        const seam = Math.min(Math.abs(colour[0]), Math.abs(colour[1]), Math.abs(Math.abs(colour[2]) - 0.64));
        const k = step(0.02, 0.045, seam);
        colour = [0.55, 0.12, 0.025].map((c) => mix(0.012, c, k));
      }
      const lit = shade(colour, at, n, info[0][10], lamp);
      const press = kind >= KIND.button ? now.buttons[kind - KIND.button] : 0;
      paint(p, lit.map((c, k) => c + colour[k] * press * 2.5));
    });
  }
  return { out, W, H, scale: samples < 48 ? 1 : 0.5 };
}

/** Straight colour and alpha, for a picture file; with `ground`, laid on the section's colour instead. */
async function save({ out, W, H, scale }, file, ground) {
  const data = Buffer.alloc(W * H * 4);
  for (let i = 0; i < out.length; i += 4) {
    const a = clamp(out[i + 3]);
    for (let k = 0; k < 3; k++) {
      const c = ground ? out[i + k] + (ground[k] / 255) * (1 - a) : a ? out[i + k] / a : 0;
      data[i + k] = Math.round(clamp(c) * 255);
    }
    data[i + 3] = ground ? 255 : Math.round(a * 255);
  }
  const picture = sharp(data, { raw: { width: W, height: H, channels: 4 } }).resize(Math.round(W * scale));
  await (file.endsWith(".png") ? picture.png() : picture.webp({ quality: 82, alphaQuality: 90 })).toFile(file);
}

const [file, which = "wide", thing = "bejaia", age] = process.argv.slice(2);
const sizes = { wide: { width: 1600, tall: 2.7, fine: 2 }, narrow: { width: 430, tall: 3.1, fine: 4 } };
if (file && file !== "only") {
  // Rougher than the real ones, to be quick.
  const rough = { fine: sizes[which.replace("-rtl", "")].fine / 2, samples: 14 };
  const at = thing.includes(",") ? thing.split(",").map(Number) : undefined;
  const picture = draw({ ...sizes[which.replace("-rtl", "")], ...rough, rtl: which.endsWith("rtl"), thing: at ? BEJAIA : THINGS.indexOf(thing), age: age ? Number(age) : RESTED, at });
  await save(picture, file, [84, 38, 40]);
} else {
  const folder = fileURLToPath(new URL("../../public/about/", import.meta.url));
  mkdirSync(folder, { recursive: true });
  for (const [name, size] of Object.entries(sizes)) for (const rtl of [false, true]) {
    const full = `${name}${rtl ? "-rtl" : ""}`;
    if (!file || full === which) await save(draw({ ...size, rtl }), `${folder}ledge-${full}-${VERSION}.webp`);
  }
}
