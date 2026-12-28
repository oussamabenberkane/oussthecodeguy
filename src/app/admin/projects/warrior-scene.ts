// Draws the warrior behind the projects pages with raw WebGL: the weather over the
// whole canvas, then the figure in the lower right as distance fields, so it stays
// sharp at any size, with a hard rim of light like a graphic novel. It reads how the
// work stands from the page itself (the sidebar's timer, the task checkboxes), so no
// page has to tell it anything.

import { build, random, surface } from "@/components/reel-gl";
import { along, cloth, player, skeleton, type Costume, type Mood, type Point, type Pose, type Skeleton } from "./warrior-body";

/** A task was marked done. Checkboxes are heard anyway; this is for anything else. */
export const DONE_EVENT = "work:done";

const SEGMENTS = 48;
const CORNERS = 8;
const TRAIL = 16;
/** The patch of the figure's world that is drawn, in figure heights. */
const BOX = { left: -0.92, right: 0.62, bottom: -0.14, top: 1.52 };
/** Layers, back to front. */
const BEHIND = 0, CLOTH = 1, BODY = 2, FRONT = 3, STEEL = 4;

const figureVertex = `
attribute vec2 a_at;
uniform vec4 u_box;
varying vec2 v_p;
void main() {
  v_p = mix(u_box.xy, u_box.zw, a_at * .5 + .5);
  gl_Position = vec4(a_at, 0., 1.);
}`;

const figureFragment = `
precision highp float;
varying vec2 v_p;
uniform vec4 u_seg[${SEGMENTS}];
uniform vec3 u_info[${SEGMENTS}];
uniform vec2 u_coat[${CORNERS}];
uniform float u_noir, u_form, u_px, u_time, u_hot;
uniform vec3 u_flash;

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float coat(vec2 p) {
  float d = dot(p - u_coat[0], p - u_coat[0]);
  float s = 1.;
  vec2 b = u_coat[${CORNERS - 1}];
  for (int i = 0; i < ${CORNERS}; i++) {
    vec2 a = u_coat[i];
    vec2 e = b - a, w = p - a;
    vec2 q = w - e * clamp(dot(w, e) / max(dot(e, e), 1e-6), 0., 1.);
    d = min(d, dot(q, q));
    bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
    b = a;
  }
  return s * sqrt(d) - .006;
}
/* Distance to each layer: behind, cloth, body, front arm, steel. */
void layers(vec2 p, out vec4 d, out float steel) {
  d = vec4(9.);
  steel = 9.;
  for (int i = 0; i < ${SEGMENTS}; i++) {
    vec4 s = u_seg[i];
    vec3 n = u_info[i];
    if (n.z < 0.) continue;
    vec2 ba = s.zw - s.xy, pa = p - s.xy;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.);
    float v = length(pa - ba * h) - mix(n.x, n.y, h);
    if (n.z < .5) d.x = min(d.x, v);
    else if (n.z < 1.5) d.y = min(d.y, v);
    else if (n.z < 2.5) d.z = min(d.z, v);
    else if (n.z < 3.5) d.w = min(d.w, v);
    else steel = min(steel, v);
  }
  /* Desert tunic with the body; the long coat behind the legs. */
  if (u_noir < .5) d.z = min(d.z, coat(p));
  else d.y = min(d.y, coat(p));
}

void main() {
  vec2 p = v_p;
  float px = u_px;
  vec3 key = mix(vec3(1., .66, .24), vec3(.80, .89, 1.), u_noir);
  vec3 second = mix(vec3(.75, .13, .09), vec3(.88, .08, .11), u_noir);
  vec3 ink = mix(vec3(.035, .022, .018), vec3(.016, .02, .028), u_noir);

  /* ---- the sky behind: a low sun over ruins, or a moon over the city ---- */
  vec2 c = mix(vec2(-.02, .66), vec2(.04, .72), u_noir);
  float r = length(p - c);
  float disc = smoothstep(px * 2., -px * 2., r - mix(.46, .36, u_noir));
  float band = .72 + .28 * noise(vec2(p.x * 5. + u_time * .05, p.y * 26.));
  vec3 sky = mix(mix(vec3(.55, .16, .06), vec3(.98, .62, .2), smoothstep(.25, 1.05, p.y)), vec3(.55, .63, .73), u_noir);
  float halo = exp(-max(r - .3, 0.) * 5.) * .3;
  vec3 col = sky * band;
  float a = disc * mix(.5, .42, u_noir) + halo * (1. - disc);

  float land;
  if (u_noir < .5) {
    float dune = .09 + .05 * sin(p.x * 3.3 + 1.) + .02 * sin(p.x * 9.);
    float wall = step(abs(p.x - .36), .075) * step(p.y, .42 + .02 * step(.5, fract(p.x * 22.)));
    float tower = step(abs(p.x + .5), .032) * step(p.y, .5);
    float dome = max(step(length((p - vec2(.36, .42)) * vec2(1., 1.25)), .075), step(length((p - vec2(-.5, .5)) * vec2(1.3, 1.)), .045));
    float spire = step(abs(p.x - .36), .004) * step(p.y, .56) + step(abs(p.x + .5), .003) * step(p.y, .6);
    land = max(max(step(p.y, dune), max(wall, tower)), max(dome, min(spire, 1.)));
  } else {
    float col_ = floor(p.x * 11.);
    float high = .08 + .34 * hash(vec2(col_, 3.));
    land = step(p.y, high) * step(.05, fract(p.x * 11.)) ;
    land = max(land, step(abs(p.x - .43), .05) * step(p.y, .5) );
  }
  float edge = smoothstep(.78, .2, length((p - vec2(-.08, .42)) * vec2(1., .9)));
  vec3 far = mix(vec3(.075, .034, .022), vec3(.055, .072, .105), u_noir);
  float lit = u_noir * land * step(.86, hash(floor(p * vec2(55., 38.)))) * step(.35, fract(p.x * 55.)) * step(.4, fract(p.y * 38.)) * step(.02, p.y);
  col = mix(col, far + lit * vec3(.75, .58, .3), land);
  a = mix(a, .85 * edge + lit * .1, land * step(.001, edge));

  /* ---- what the figure stands on ---- */
  float top = .0 - .012 * noise(vec2(p.x * 30., 0.));
  float ledge = smoothstep(px, -px, p.y - top) * smoothstep(.62, .42, abs(p.x + .08)) * smoothstep(-.14, -.05, p.y);
  col = mix(col, ink + key * smoothstep(.014, 0., top - p.y) * .55, ledge);
  a = max(a, ledge);

  /* ---- the figure ---- */
  vec4 d, lightA, lightB;
  float steel, sA, sB;
  layers(p, d, steel);
  layers(p + vec2(-.011, .008), lightA, sA);
  layers(p + vec2(.008, .005), lightB, sB);

  float nearest = min(min(d.x, d.y), min(d.z, d.w));
  float grain = noise(p * 70.) * .6 + noise(p * 23.) * .4;
  float there = smoothstep(u_form * 1.3 - .3, u_form * 1.3, grain);
  float shown = 1. - there;
  float halo2 = smoothstep(.028, 0., nearest) * .6 * shown;
  col = mix(col, vec3(0.), halo2);
  a = mix(a, 1., halo2);

  for (int k = 0; k < 4; k++) {
    float v = d.x, l = lightA.x, m = lightB.x;
    vec3 body = mix(ink, far, .6);
    if (k == 1) { v = d.y; l = lightA.y; m = lightB.y; body = mix(vec3(.46, .05, .035), vec3(.095, .11, .14), u_noir); }
    if (k == 2) { v = d.z; l = lightA.z; m = lightB.z; body = ink; }
    if (k == 3) { v = d.w; l = lightA.w; m = lightB.w; body = ink * 1.5; }
    float inside = smoothstep(px, -px, v) * shown;
    float rim = smoothstep(-px, px, l) * (k == 0 ? .45 : .95);
    float back = smoothstep(-px, px, m) * .75;
    /* Ink hatching where the light runs out. */
    float hatch = step(.78, fract((p.x + p.y) * 90.)) * smoothstep(-.004, -.016, v) * .05;
    vec3 shade = body + hatch * key;
    shade = mix(shade, second, back);
    shade = mix(shade, key, rim);
    col = mix(col, shade, inside);
    a = mix(a, 1., inside);
  }

  float blade = smoothstep(px, -px, steel) * shown;
  vec3 metal = mix(mix(vec3(.72, .5, .3), vec3(1., .93, .75), u_hot), mix(vec3(.3, .35, .42), vec3(.62, .7, .8), u_hot), u_noir);
  col = mix(col, metal, blade);
  a = mix(a, 1., blade);
  float glow = exp(-max(steel, 0.) * 90.) * u_hot * (1. - u_noir) * .5 * shown;

  /* The change between the two: the figure breaks into grain with a lit edge. */
  float burn = step(.001, u_form) * step(u_form, .999) * smoothstep(.07, 0., abs(grain - u_form * 1.15 + .15)) * step(nearest, .002);
  float shot = exp(-length(p - u_flash.xy) * 24.) * u_flash.z;

  vec3 light = col * a + key * glow + key * burn + vec3(1., .82, .5) * shot * 1.6;
  float alpha = clamp(a + glow + burn + shot, 0., 1.);
  /* No hard border to the patch. */
  float soft = smoothstep(${BOX.left.toFixed(2)}, ${(BOX.left + 0.12).toFixed(2)}, p.x) * smoothstep(${BOX.top.toFixed(2)}, ${(BOX.top - 0.14).toFixed(2)}, p.y);
  gl_FragColor = vec4(light, alpha) * soft;
}`;

/* Sand driven across the page, or snow and sleet through the city. */
const weatherVertex = `
attribute vec4 a_seed;
attribute float a_end;
uniform float u_time, u_noir, u_scale;
uniform vec2 u_size;
varying vec4 v_color;
void main() {
  float depth = .35 + .65 * a_seed.z;
  float rain = u_noir * step(a_seed.w, .3);
  float snow = u_noir * (1. - rain);
  float sand = 1. - u_noir;
  vec2 speed = sand * vec2(260., -14.) + rain * vec2(150., -760.) + snow * vec2(34., -58.);
  vec2 p = a_seed.xy * u_size + speed * depth * u_time;
  p.x += (snow * 26. + sand * 8.) * sin(u_time * (.6 + a_seed.w) + a_seed.y * 40.);
  p.y += sand * 30. * sin(u_time * .7 + a_seed.x * 30.);
  p = mod(p, u_size + 40.) - 20.;
  vec2 tail = sand * vec2(-22., 1.2) + rain * vec2(-5., 26.) + snow * vec2(-3., 6.);
  p += tail * depth * a_end;
  gl_Position = vec4(p / u_size * 2. - 1., 0., 1.);
  gl_PointSize = u_scale * (snow * (1.2 + 3. * a_seed.z * a_seed.z) + sand * (1. + 1.8 * a_seed.z));
  vec3 color = sand * mix(vec3(.85, .55, .25), vec3(1., .82, .5), a_seed.w) + u_noir * vec3(.74, .82, .93);
  float alpha = (sand * .3 + rain * .3 + snow * .55) * depth * (1. - a_end * .9);
  v_color = vec4(color * alpha, alpha);
}`;

const flatFragment = `
precision mediump float;
varying vec4 v_color;
void main() { gl_FragColor = v_color; }`;

const ribbonVertex = `
attribute vec3 a_at;
uniform vec4 u_box;
uniform vec3 u_color;
varying vec4 v_color;
void main() {
  gl_Position = vec4((a_at.xy - u_box.xy) / (u_box.zw - u_box.xy) * 2. - 1., 0., 1.);
  v_color = vec4(u_color, 1.) * a_at.z;
}`;

interface Bullet { x: number; y: number; dx: number; dy: number; age: number }

/** Everything that is drawn for one instant of the figure. */
function figure(costume: Costume) {
  const seg = new Float32Array(SEGMENTS * 4);
  const info = new Float32Array(SEGMENTS * 3);
  const coatAt = new Float32Array(CORNERS * 2);
  const sash = cloth(7, 0.072, 1.1, 2.6);
  const veil = cloth(6, 0.052, 0.7, 2.4);
  const tailA = cloth(5, 0.105, 2.2, 3.1);
  const tailB = cloth(5, 0.095, 2.4, 2.1);
  const tips: Point[][] = [];

  const set = (s: Skeleton, dt: number, time: number) => {
    let n = 0;
    const line = (a: Point, b: Point, r1: number, r2: number, layer: number) => {
      seg.set([a[0], a[1], b[0], b[1]], n * 4);
      info.set([r1, r2, layer], n * 3);
      n++;
    };
    const chain = (points: Point[], r1: number, r2: number, layer: number) => {
      for (let i = 1; i < points.length; i++) {
        const k = (i - 1) / (points.length - 1);
        const l = i / (points.length - 1);
        line(points[i - 1], points[i], r1 + (r2 - r1) * k, r1 + (r2 - r1) * l, layer);
      }
    };
    const { hip, chest, neck, head, legs, arms } = s;
    const dark = costume === "noir";

    legs.forEach(({ knee, foot }, i) => {
      const layer = i ? BEHIND : BODY;
      line(hip, knee, dark ? 0.052 : 0.058, dark ? 0.035 : 0.04, layer);
      line(knee, foot, dark ? 0.036 : 0.042, 0.02, layer);
      line(foot, [foot[0] - 0.062, foot[1] - 0.004], 0.024, 0.013, layer);
    });
    line(hip, chest, dark ? 0.064 : 0.048, dark ? 0.084 : 0.078, dark ? CLOTH : BODY);
    line(chest, neck, dark ? 0.084 : 0.078, 0.042, dark ? CLOTH : BODY);
    line(neck, head, 0.024, 0.024, BODY);
    line(head, head, 0.052, 0.052, BODY);
    line(head, [head[0] - 0.052, head[1] - 0.022], 0.022, 0.006, BODY); // jaw
    if (dark) {
      // Short swept hair and a turned-up collar.
      line([head[0] + 0.004, head[1] + 0.024], [head[0] - 0.036, head[1] + 0.042], 0.038, 0.012, BODY);
      line([neck[0] + 0.035, neck[1] - 0.01], [neck[0] + 0.052, neck[1] + 0.052], 0.026, 0.006, BODY);
      line([neck[0] - 0.038, neck[1] - 0.01], [neck[0] - 0.056, neck[1] + 0.036], 0.02, 0.005, BODY);
    } else {
      // A wound headcloth, a short beard and a pauldron on the sword shoulder.
      line([head[0] - 0.02, head[1] + 0.028], [head[0] + 0.032, head[1] + 0.026], 0.04, 0.042, BODY);
      line([head[0] - 0.03, head[1] - 0.03], [head[0] - 0.042, head[1] - 0.072], 0.02, 0.004, BODY);
      line(arms[0].shoulder, along(arms[0].shoulder, 40, 0.05), 0.05, 0.022, FRONT);
    }

    arms.forEach(({ shoulder, elbow, hand, blade }, i) => {
      const layer = i ? BEHIND : FRONT;
      line(shoulder, elbow, dark ? 0.04 : 0.036, 0.026, layer);
      line(elbow, hand, dark ? 0.028 : 0.032, 0.017, layer);
      line(hand, hand, 0.022, 0.022, layer);
      if (dark) {
        const muzzle = along(hand, blade, 0.098);
        line(hand, muzzle, 0.019, 0.017, STEEL);
        line(hand, along(hand, blade - 80, 0.048), 0.015, 0.012, STEEL);
        tips[i] = [hand, muzzle];
      } else {
        // A curved blade: three short cuts, each turned a little further.
        const length = i ? 0.085 : 0.15;
        const root = along(hand, blade, 0.025);
        const a = along(root, blade - 6, length);
        const b = along(a, blade + 9, length);
        const c = along(b, blade + 30, length * 0.8);
        line(along(hand, blade + 180, 0.04), root, 0.011, 0.011, layer);
        line(along(root, blade + 90, 0.028), along(root, blade - 90, 0.028), 0.008, 0.008, STEEL);
        line(root, a, 0.011, 0.015, STEEL);
        line(a, b, 0.015, 0.016, STEEL);
        line(b, c, 0.016, 0.001, STEEL);
        tips[i] = [root, c];
      }
    });

    if (dt > 0) {
      if (dark) {
        tailA.move([hip[0] + 0.035, hip[1] + 0.02], dt, time);
        tailB.move([hip[0] + 0.005, hip[1]], dt, time + 1.7);
      } else {
        sash.move([hip[0] + 0.035, hip[1] + 0.03], dt, time);
        veil.move([head[0] + 0.045, head[1] + 0.035], dt, time + 0.8);
      }
    }
    let corners: Point[];
    if (dark) {
      // The long coat: shoulders, then down to wherever the tails have blown.
      chain(tailA.points, 0.066, 0.014, CLOTH);
      chain(tailB.points, 0.056, 0.01, CLOTH);
      corners = [
        [neck[0] + 0.052, neck[1] - 0.02],
        [chest[0] + 0.082, chest[1] - 0.04],
        tailA.points[2],
        tailA.points[4],
        tailB.points[4],
        tailB.points[2],
        [hip[0] - 0.095, hip[1] - 0.17],
        [chest[0] - 0.082, chest[1]],
      ];
    } else {
      chain(sash.points, 0.03, 0.004, CLOTH);
      chain(veil.points, 0.024, 0.003, CLOTH);
      line([hip[0] - 0.045, hip[1] + 0.035], [hip[0] + 0.045, hip[1] + 0.035], 0.022, 0.022, CLOTH);
      // A split tunic to the knees.
      const [f, b] = legs;
      corners = [
        [hip[0] - 0.05, hip[1] + 0.05],
        [hip[0] + 0.052, hip[1] + 0.05],
        [hip[0] + 0.07, hip[1] - 0.04],
        [b.knee[0] + 0.06, b.knee[1] + 0.05],
        [b.knee[0] - 0.01, b.knee[1] + 0.07],
        [hip[0], hip[1] - 0.06],
        [f.knee[0] + 0.015, f.knee[1] + 0.065],
        [f.knee[0] - 0.045, f.knee[1] + 0.085],
      ];
    }
    corners.forEach((p, i) => coatAt.set(p, i * 2));
    for (; n < SEGMENTS; n++) info.set([0, 0, -1], n * 3);
  };

  return { seg, info, coatAt, tips, set };
}

/** How the work stands, read off the page. */
function moodNow(hall: HTMLElement): Mood {
  const page = hall.closest(".adm") ?? hall;
  // This page's own timer first; else any that runs keeps the fight going.
  if (page.querySelector(".wk-desk[data-paused]")) return "rest";
  if (page.querySelector(".wk-chip:not([data-paused], [data-rest]), .wk-desk[data-on], .wk-project[data-on]")) return "fight";
  return page.querySelector(".wk-chip") ? "rest" : "watch";
}

export interface Warrior {
  style: (style: string) => void;
  dispose: () => void;
}

export function createWarrior(canvas: HTMLCanvasElement, hall: HTMLElement, first: string): Warrior | null {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  const small = window.matchMedia("(max-width: 780px), (pointer: coarse)").matches;
  // A phone gets the still picture too, upright or on its side: it saves the battery.
  const reduced = window.matchMedia(
    "(prefers-reduced-motion: reduce), (max-width: 780px), (pointer: coarse) and (max-height: 500px)",
  );
  const page = (hall.closest(".adm") as HTMLElement | null) ?? hall;

  const costumeOf = (style: string): Costume => (style === "noir" ? "noir" : "desert");
  let costume = costumeOf(first);
  let wanted = costume;
  let body = figure(costume);
  let form = 1;
  const act = player();
  let mood: Mood = "watch";

  let programs: ReturnType<typeof compile>;
  const compile = () => {
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const count = small ? 260 : 700;
    const rand = random(7);
    const flakes = new Float32Array(count * 2 * 5);
    for (let i = 0; i < count; i++) {
      const seed = [rand(), rand(), rand(), rand()];
      flakes.set([...seed, 0, ...seed, 1], i * 10);
    }
    const sky = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, sky);
    gl.bufferData(gl.ARRAY_BUFFER, flakes, gl.STATIC_DRAW);
    return {
      count,
      quad,
      sky,
      moving: gl.createBuffer(),
      figure: build(gl, figureVertex, figureFragment),
      weather: build(gl, weatherVertex, flatFragment),
      ribbon: build(gl, ribbonVertex, flatFragment),
    };
  };
  try {
    programs = compile();
  } catch {
    return null;
  }

  const screen = surface(gl, canvas, true);
  /** The figure's patch in CSS pixels from the canvas's lower right. */
  const patch = { width: 1, height: 1, bottom: 0, right: 0 };
  let placed = "";
  /** Says whether anything moved: resizing the canvas wipes it, so only then. */
  const place = () => {
    const bounds = hall.getBoundingClientRect();
    const left = Math.max(0, bounds.left);
    const across = Math.min(bounds.right, document.documentElement.clientWidth) - left;
    const narrow = window.innerWidth <= 780;
    let height = narrow ? Math.min(330, window.innerHeight * 0.45) : Math.min(660, window.innerHeight * 0.82);
    // The music bar runs along the bottom: the warrior stands on top of it.
    const panel = page.querySelector<HTMLElement>(":scope > .mp:not([hidden])");
    const under = panel ? Math.max(0, window.innerHeight - panel.getBoundingClientRect().top) : 0;
    height = Math.min(height, window.innerHeight - under);
    patch.height = height;
    patch.width = (height * (BOX.right - BOX.left)) / (BOX.top - BOX.bottom);
    patch.bottom = under;
    patch.right = narrow ? -patch.width * 0.12 : 0;
    const now = [left, across, window.innerHeight, height, under].map(Math.round).join();
    if (now === placed) return false;
    placed = now;
    canvas.style.left = `${left}px`;
    canvas.style.width = `${across}px`;
    screen.resize();
    return true;
  };

  let time = 3;
  let sky = 3;
  let flash = 0;
  let slow = 0;
  const trails: Point[][][] = [[], []];
  let bullets: Bullet[] = [];
  let fired = 0;
  let shot: [number, number, number] = [0, 0, 0];

  const attribute = (location: number, size: number, stride = 0, offset = 0) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
  };
  const only = (locations: number[]) => {
    for (let i = 0; i < 4; i++) if (!locations.includes(i)) gl.disableVertexAttribArray(i);
  };

  const draw = (dt: number) => {
    const still = reduced.matches;
    const noirness = costume === "noir" ? 1 : 0;
    // Bullet time: the world slows while blades are moving, and nearly stops for a blow.
    const speed = act.striking ? 0.1 : mood === "fight" ? 0.42 : 1;
    slow = slow ? slow + (speed - slow) * Math.min(1, dt * 4) : speed;
    time += dt;
    sky += dt * slow;

    if (wanted !== costume) {
      form = Math.max(0, form - dt * 2.6);
      if (form === 0 || still) {
        costume = wanted;
        body = figure(costume);
        trails[0].length = trails[1].length = bullets.length = 0;
      }
    } else form = still ? 1 : Math.min(1, form + dt * 1.5);

    const pose: Pose = still ? act.still(costume) : act.advance(dt, costume);
    const bones = skeleton(pose, still ? 0 : Math.sin(time * 1.7));
    if (still) {
      // Let the cloth settle in the wind once, then leave it.
      for (let i = 0; i < 90; i++) body.set(bones, 1 / 60, i / 60);
    } else body.set(bones, dt * (act.striking ? 0.5 : 1), time);

    // Steel leaves a streak; pistols leave their rounds hanging in the air.
    let hot = 0;
    body.tips.forEach((pair, i) => {
      const trail = trails[i];
      const before = trail[0]?.[1];
      const moved = before && dt ? Math.hypot(pair[1][0] - before[0], pair[1][1] - before[1]) / dt : 0;
      hot = Math.max(hot, Math.min(1, moved / 1.6));
      trail.unshift(pair.map((p) => [p[0], p[1]] as Point));
      if (trail.length > TRAIL) trail.pop();
    });
    flash = Math.max(0, flash - dt * 1.4);
    hot = Math.max(hot, flash);
    shot = [shot[0], shot[1], Math.max(0, shot[2] - dt * 7)];
    const level = [pose[8], pose[11]].map((a) => Math.abs(Math.abs(a) - 90) < 9);
    if (noirness && !still && (mood === "fight" || act.striking) && time - fired > (act.striking ? 0.14 : 0.55)) {
      const i = level[0] && (fired * 10) % 2 < 1 ? 0 : level[1] ? 1 : level[0] ? 0 : -1;
      if (i >= 0) {
        const [hand, muzzle] = body.tips[i];
        const dx = muzzle[0] - hand[0], dy = muzzle[1] - hand[1], d = Math.hypot(dx, dy) || 1;
        bullets.push({ x: muzzle[0], y: muzzle[1], dx: dx / d, dy: dy / d, age: 0 });
        shot = [muzzle[0], muzzle[1], 1];
        fired = time;
      }
    }
    for (const b of bullets) {
      b.x += b.dx * dt * 0.55;
      b.y += b.dy * dt * 0.55;
      b.age += dt;
    }
    bullets = bullets.filter((b) => b.age < 2.2 && b.x > BOX.left && b.x < BOX.right);

    // Only while moving: the slower pace of standing still would read as a slow machine.
    if (mood === "fight" || act.striking) screen.watch();
    const { width, height, dpr } = screen;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const { figure: fig, weather, ribbon, quad, sky: skyBuffer, moving, count } = programs;
    gl.useProgram(weather.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuffer);
    only([weather.at("a_seed")]);
    gl.uniform1f(weather.u("u_time"), sky);
    gl.uniform1f(weather.u("u_noir"), noirness);
    gl.uniform1f(weather.u("u_scale"), dpr);
    gl.uniform2f(weather.u("u_size"), width, height);
    attribute(weather.at("a_seed"), 4, 40);
    // One grain per pair of vertices, then the same pairs as head-and-tail streaks.
    gl.disableVertexAttribArray(weather.at("a_end"));
    gl.drawArrays(gl.POINTS, 0, count);
    attribute(weather.at("a_seed"), 4, 20);
    attribute(weather.at("a_end"), 1, 20, 16);
    gl.drawArrays(gl.LINES, 0, count * 2);

    // The figure, in its own patch of the canvas.
    const w = Math.round(patch.width * dpr), h = Math.round(patch.height * dpr);
    gl.viewport(canvas.width - w - Math.round(patch.right * dpr), Math.round(patch.bottom * dpr), w, h);
    gl.useProgram(fig.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    only([fig.at("a_at")]);
    attribute(fig.at("a_at"), 2);
    gl.uniform4f(fig.u("u_box"), BOX.left, BOX.bottom, BOX.right, BOX.top);
    gl.uniform4fv(fig.u("u_seg"), body.seg);
    gl.uniform3fv(fig.u("u_info"), body.info);
    gl.uniform2fv(fig.u("u_coat"), body.coatAt);
    gl.uniform1f(fig.u("u_noir"), noirness);
    gl.uniform1f(fig.u("u_form"), form);
    gl.uniform1f(fig.u("u_px"), (BOX.top - BOX.bottom) / h);
    gl.uniform1f(fig.u("u_time"), time);
    gl.uniform1f(fig.u("u_hot"), hot);
    gl.uniform3f(fig.u("u_flash"), ...shot);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (!still) {
      gl.useProgram(ribbon.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, moving);
      only([ribbon.at("a_at")]);
      gl.uniform4f(ribbon.u("u_box"), BOX.left, BOX.bottom, BOX.right, BOX.top);
      const send = (data: number[], mode: number, color: [number, number, number]) => {
        if (!data.length) return;
        gl.uniform3f(ribbon.u("u_color"), ...color);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STREAM_DRAW);
        attribute(ribbon.at("a_at"), 3);
        gl.drawArrays(mode, 0, data.length / 3);
      };
      if (noirness) {
        const lines: number[] = [];
        for (const b of bullets) {
          const fade = Math.max(0, 1 - b.age / 2.2);
          lines.push(b.x, b.y, fade, b.x - b.dx * 0.13, b.y - b.dy * 0.13, 0);
          // Rings in the air behind each round.
          for (let k = 1; k <= 3; k++) {
            const x = b.x - b.dx * 0.05 * k, y = b.y - b.dy * 0.05 * k, r = 0.008 * k;
            for (let s = 0; s < 10; s++)
              for (const t of [s, s + 1]) {
                const a = (t / 10) * Math.PI * 2;
                lines.push(
                  x + Math.cos(a) * r * 0.4 * b.dx - Math.sin(a) * r * b.dy,
                  y + Math.cos(a) * r * 0.4 * b.dy + Math.sin(a) * r * b.dx,
                  fade * 0.3,
                );
              }
          }
        }
        send(lines, gl.LINES, [0.85, 0.92, 1]);
      } else {
        for (const trail of trails) {
          const strip: number[] = [];
          trail.forEach(([root, tip], i) => {
            const fade = (1 - i / TRAIL) ** 2 * hot * 0.55;
            strip.push(tip[0], tip[1], fade, root[0] + (tip[0] - root[0]) * 0.45, root[1] + (tip[1] - root[1]) * 0.45, 0);
          });
          send(strip, gl.TRIANGLE_STRIP, flash ? [1, 0.9, 0.7] : [0.95, 0.6, 0.22]);
        }
      }
    }
    if (flash > 0.55 && !still) {
      // The blow lands: one short flare over the whole canvas.
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(ribbon.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, moving);
      only([ribbon.at("a_at")]);
      gl.uniform4f(ribbon.u("u_box"), 0, 0, 1, 1);
      const k = (flash - 0.55) * 0.3;
      gl.uniform3f(ribbon.u("u_color"), noirness ? 0.8 : 1, noirness ? 0.86 : 0.72, noirness ? 1 : 0.4);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 0, k, 0, 1, 0, 1, 1, k * 0.3]), gl.STREAM_DRAW);
      attribute(ribbon.at("a_at"), 3);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };

  let frame = 0;
  let last = 0;
  let lost = false;
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // Standing and kneeling don't need every frame.
    const busy = mood === "fight" || act.striking || form < 1 || wanted !== costume;
    if (last && now - last < (busy ? 15 : 31)) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    draw(dt);
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  };
  /** Runs while it can be seen; with reduced motion or on a phone, one picture per change. */
  const wake = () => {
    if (lost || document.hidden) return stop();
    if (reduced.matches) {
      stop();
      draw(0);
    } else if (!frame) frame = requestAnimationFrame(loop);
  };

  const look = () => {
    const next = moodNow(hall);
    const turned = next !== mood;
    if (turned) {
      mood = next;
      act.mood(next);
    }
    if (place() || turned || !reduced.matches) wake();
  };
  let queued = 0;
  const later = () => {
    if (!queued) queued = requestAnimationFrame(() => ((queued = 0), look()));
  };
  const watcher = new MutationObserver(later);
  watcher.observe(page, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["data-on", "data-paused", "data-rest", "hidden"],
  });
  const sizes = new ResizeObserver(later);
  sizes.observe(hall);

  let struck = 0;
  const strike = () => {
    if (reduced.matches || performance.now() - struck < 900) return;
    struck = performance.now();
    flash = 1;
    act.blow();
  };
  const ticked = (event: Event) => {
    const box = event.target;
    if (box instanceof HTMLInputElement && box.checked && box.closest(".wk-task .wk-check")) strike();
  };
  const restored = () => {
    lost = false;
    programs = compile();
    placed = "";
    look();
    wake();
  };
  const dropped = (event: Event) => {
    event.preventDefault();
    lost = true;
    stop();
  };

  hall.addEventListener("change", ticked, true);
  window.addEventListener(DONE_EVENT, strike);
  window.addEventListener("resize", later);
  document.addEventListener("visibilitychange", wake);
  reduced.addEventListener("change", wake);
  canvas.addEventListener("webglcontextlost", dropped);
  canvas.addEventListener("webglcontextrestored", restored);
  look();

  return {
    style(style) {
      wanted = costumeOf(style);
      wake();
    },
    dispose() {
      stop();
      cancelAnimationFrame(queued);
      watcher.disconnect();
      sizes.disconnect();
      hall.removeEventListener("change", ticked, true);
      window.removeEventListener(DONE_EVENT, strike);
      window.removeEventListener("resize", later);
      document.removeEventListener("visibilitychange", wake);
      reduced.removeEventListener("change", wake);
      canvas.removeEventListener("webglcontextlost", dropped);
      canvas.removeEventListener("webglcontextrestored", restored);
      for (const b of [programs.quad, programs.sky, programs.moving]) gl.deleteBuffer(b);
      for (const p of [programs.figure, programs.weather, programs.ribbon]) gl.deleteProgram(p.program);
    },
  };
}
