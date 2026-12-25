// Béjaïa at night in raw WebGL: one full-screen shader for the sky, the
// mountains, the sea that mirrors them and the lighthouse beam, then a quad for
// each lit window and one for its reflection. Everything is measured in the
// units of bay-shape.ts, with y pointing up from the waterline.

import { FAR, FORT, GOURAYA, LAMP, LEFT, RIGHT, SEA, WIDTH, heightAt, townWindows } from "./bay-shape";
import { build, random, surface } from "./reel-gl";

const COLUMNS = 2048; // samples of the skyline
const TALLEST = 300; // the height a full sample stands for
const WINDOWS = 260;
export const RINGS = 4;

export type Place = {
  /** CSS pixels per unit, then where the middle of the drawing and the waterline are on the canvas. */
  scale: number;
  middle: number;
  horizon: number;
  /** Colour of the section above, 0 to 1. */
  sky: [number, number, number];
};
export type Night = {
  time: number;
  /** The haze in the sky and the light of the lamp, both 0 to 1. */
  glow: ArrayLike<number>;
  light: ArrayLike<number>;
  /** Where the beam points. */
  aim: [x: number, y: number];
  /** Ripples: x, y and age in seconds of each, RINGS of them; age < 0 is none. */
  rings: Float32Array;
};

const common = `
precision highp float;
uniform float u_time;
uniform vec2 u_aim;
const vec2 LAMP = vec2(${LAMP[0].toFixed(1)}, ${(SEA - LAMP[1]).toFixed(1)});

float sq(float v) { return v * v; }
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
// The sea in perspective: small and flat at the horizon, wide near the viewer.
float waves(float x, float depth) {
  float l = depth + 6.;
  vec2 w = vec2((x - 800.) * 6. / l, 34. * log(l));
  return noise(w + vec2(u_time * .25, -u_time * .9))
       + noise(w * vec2(1.9, 1.7) + vec2(-u_time * .35, -u_time * 1.4)) - 1.;
}
// How much of the beam passes through a point. Over the sea it stops at the
// water it lights; pointed at the sky it runs on.
float beam(vec2 p) {
  vec2 to = u_aim - LAMP, from = p - LAMP;
  float reach = max(length(to), 1.);
  vec2 dir = to / reach;
  float along = dot(from, dir), across = dir.x * from.y - dir.y * from.x;
  float width = 2.5 + max(along, 0.) * .075;
  float sea = smoothstep(4., -14., u_aim.y);
  float end = mix(1., smoothstep(reach * 1.12, reach * .7, along), sea);
  return exp(-2. * across * across / (width * width)) * smoothstep(0., 8., along)
       * exp(-max(along, 0.) / 380.) * end;
}`;

const backVertex = `
attribute vec2 a_corner;
void main() { gl_Position = vec4(a_corner, 0., 1.); }`;

const backFragment = `${common}
uniform sampler2D u_ridge;
uniform vec4 u_frame; // units per pixel, the drawing's middle, the waterline, the top in units
uniform vec3 u_sky;
uniform vec3 u_rings[${RINGS}];
uniform vec3 u_glow;
uniform vec3 u_light;
vec3 HORIZON; // tinted by the light
const vec3 DEEP = vec3(.016, .078, .122);

vec2 column(float i) {
  vec4 c = texture2D(u_ridge, vec2((i + .5) / ${COLUMNS}., .5)) * 255.;
  return (c.rb * 256. + c.ga) / 65535. * ${TALLEST}.;
}
vec2 ridge(float x) {
  float t = clamp((x - (${LEFT}.)) / ${RIGHT - LEFT}., 0., 1.) * ${COLUMNS - 1}., i = floor(t);
  return mix(column(i), column(min(i + 1., ${COLUMNS - 1}.)), t - i);
}
float stars(vec2 p) {
  vec2 cell = floor(p / 30.);
  float pick = hash(cell);
  vec2 at = (cell + .2 + .6 * vec2(hash(cell + 7.), hash(cell + 19.))) * 30.;
  float size = max(.55 + .7 * fract(pick * 57.), u_frame.x * .9);
  float light = smoothstep(size, 0., length(p - at)) * step(.55, pick);
  return light * (.55 + .45 * sin(u_time * (.4 + pick) + pick * 90.)) * (.4 + .6 * fract(pick * 31.));
}
// Everything above the water. The sea calls it with the mirrored point and a
// softer edge.
vec3 land(vec2 p, float soft, float real) {
  float up = clamp(p.y / u_frame.w, 0., 1.);
  vec3 col = mix(HORIZON, u_sky, 1. - pow(1. - up, 2.2));
  float town = (p.x - 580.) / 330.;
  // The light's haze, a wide soft oval that is gone before the top.
  vec2 haze = vec2(p.x - 900., p.y - 150.) / vec2(620., 230.);
  col = mix(col, u_glow, .85 * exp(-dot(haze, haze)) * smoothstep(1., .55, up));
  col += vec3(.30, .18, .07) * .55 * exp(-town * town - p.y / 55.);
  if (real > .5) col += vec3(.86, .92, .96) * stars(p) * smoothstep(60., 170., p.y)
    * (.8 - .55 * smoothstep(.55, .85, up)); // fainter behind the text

  vec2 h = ridge(p.x);
  float mist = noise(vec2(p.x * .009 - u_time * .035, p.y * .035)) * .65
             + noise(vec2(p.x * .023 + u_time * .02, p.y * .07 + 9.)) * .35;

  vec3 far = mix(vec3(.05, .19, .285), HORIZON, .65 * exp(-p.y / 30.));
  col = mix(col, far, smoothstep(-soft, soft, h.y - p.y) * smoothstep(0., 3., h.y));
  col = mix(col, HORIZON * 1.12, .5 * mist * exp(-sq((p.y - 34.) / 34.)));

  float below = h.x - p.y;
  float relief = noise(vec2(p.x * .045 + p.y * .05, p.y * .04 - p.x * .012)) * .6
               + noise(vec2(p.x * .13 - p.y * .09, p.y * .1)) * .4;
  vec3 near = vec3(.02, .088, .138) + vec3(.022, .055, .07) * relief * smoothstep(0., 90., below + 30.);
  near += HORIZON * .22 * exp(-max(below, 0.) / 5.);
  near = mix(near, HORIZON * .8, .55 * mist * exp(-sq((p.y - 62.) / 38.)));
  near += vec3(.32, .20, .09) * .30 * exp(-town * town * 1.6 - p.y / 38.);
  near += u_light * beam(p) * (.12 + .5 * relief);
  return mix(col, near, smoothstep(-soft, soft, below) * smoothstep(0., 3., h.x));
}

void main() {
  HORIZON = mix(vec3(.09, .29, .41), u_glow * 1.1, .55);
  float unit = u_frame.x;
  vec2 p = vec2(${WIDTH / 2}. + (gl_FragCoord.x - u_frame.y) * unit, (gl_FragCoord.y - u_frame.z) * unit);
  float facing = exp(-sq((u_aim.x - LAMP.x) / 130.)) * smoothstep(10., -30., u_aim.y);
  vec3 col;

  if (p.y >= 0.) {
    col = land(p, unit, 1.);
    float rise = (p.y - ${(SEA - 166).toFixed(1)}) / 15.;
    float tower = smoothstep(unit, -unit, abs(p.x - LAMP.x) - mix(3.2, 1.8, rise))
                * step(-.2, rise) * step(rise, 1.);
    col = mix(col, vec3(.62, .70, .74), tower);
  } else {
    float d = -p.y;
    float calm = smoothstep(0., 14., d);
    float n = waves(p.x, d), ring = 0.;
    for (int i = 0; i < ${RINGS}; i++) {
      vec3 r = u_rings[i];
      if (r.z < 0.) continue;
      float size = 24. - r.y;
      float away = length(vec2(p.x - r.x, (p.y - r.y) * 4.)) / size - r.z * .85;
      ring += sin(away * 22.) * exp(-away * away * 14.) * exp(-r.z * 1.1) * smoothstep(0., .15, r.z);
    }
    n += ring * 1.5;
    float sway = (1.5 + d * .22) * calm;
    vec2 mirrored = vec2(p.x + n * sway * .25, max(d * .92 + n * sway, 0.));
    col = land(mirrored, .8 + d * .1, 0.);
    float down = d / (u_frame.z * unit);
    col = mix(col, DEEP, .3 + .55 * smoothstep(0., .9, down));
    col += HORIZON * .13 * smoothstep(.2, .9, n) * calm * (1. - .6 * down);
    col += HORIZON * .5 * max(ring, 0.);

    float glint = smoothstep(-.15, .6, n);
    // the lamp's own path on the water, then the pool the beam lights
    float path = (p.x - LAMP.x + n * sway * .5) / (3. + d * .07);
    col += u_light * exp(-path * path) * exp(-d / 85.) * (.12 + .6 * glint) * (.55 + .45 * facing);
    vec2 e = vec2(p.x - u_aim.x, (p.y - u_aim.y) * 4.) / (70. + max(-u_aim.y, 0.) * .9);
    float pool = exp(-1.5 * dot(e, e)) * smoothstep(4., -14., u_aim.y);
    col += u_light * pool * (.07 + .42 * glint);
  }

  // The beam in the air, dimmer over the text at the top.
  float air = beam(p) * mix(1., .4, smoothstep(170., 300., p.y)) * (p.y < 0. ? .55 : 1.);
  col += u_light * air * .34;
  float glow = length(p - LAMP);
  col += u_light * (exp(-glow / 20.) * (.4 + .6 * facing) + exp(-glow / 70.) * .22 * facing);
  col += mix(u_light, vec3(1.), .6) * smoothstep(4., 1.5, glow);
  // A little grain keeps the dark gradients from banding.
  gl_FragColor = vec4(col + (hash(gl_FragCoord.xy) - .5) / 200., 1.);
}`;

const lightVertex = `${common}
attribute vec4 a_light;  // x, height, seed, 1 for a reflection
attribute vec2 a_corner;
uniform vec4 u_lens;     // half the view in units, its centre's height, units per pixel
uniform float u_centre;  // the view's centre across
varying vec2 v_corner;
varying vec2 v_at;
varying vec4 v_light;
void main() {
  float seed = a_light.z;
  vec2 centre = a_light.xy;
  vec2 size = vec2(max(2.6 + 2.4 * seed, u_lens.w * 2.5));
  if (a_light.w > .5) {
    float reach = 16. + a_light.y * .5 + 16. * seed;
    centre.y = -a_light.y * .5 - reach;
    size = vec2(3.5 + 2. * seed, reach);
  }
  float lit = .72 + .28 * sin(u_time * (.3 + seed) + seed * 80.);
  lit *= .45 + .55 * seed + 1.6 * beam(a_light.xy);
  v_corner = a_corner;
  v_at = centre + a_corner * size;
  v_light = vec4(mix(vec3(1., .70, .34), vec3(1., .88, .66), fract(seed * 13.)) * lit, a_light.w);
  gl_Position = vec4((v_at - vec2(u_centre, u_lens.z)) / u_lens.xy, 0., 1.);
}`;

const lightFragment = `${common}
varying vec2 v_corner;
varying vec2 v_at;
varying vec4 v_light;
void main() {
  float light;
  if (v_light.w > .5) {
    if (v_at.y > 0.) discard;
    float n = waves(v_at.x, -v_at.y);
    float side = v_corner.x + n * .5;
    light = exp(-5. * side * side) * smoothstep(1., .1, abs(v_corner.y)) * smoothstep(-.2, .6, n) * .5;
    light *= smoothstep(1., .7, abs(v_corner.x));
  } else {
    float r = length(v_corner);
    light = (exp(-r * r * 14.) + .22 * exp(-r * r * 3.)) * smoothstep(1., .7, r);
  }
  gl_FragColor = vec4(v_light.rgb * light, 0.);
}`;

/** The skyline as 16-bit heights: Gouraya and its fort, then the far mountains. */
function skyline() {
  const data = new Uint8Array(COLUMNS * 4);
  const roll = random(6);
  const bumps = Array.from({ length: 402 }, () => roll() - 0.5);
  const rough = (x: number) => {
    const i = Math.floor(x), t = x - i;
    const from = bumps.at(i % bumps.length)!, to = bumps.at((i + 1) % bumps.length)!;
    return from + (to - from) * t;
  };
  for (let i = 0; i < COLUMNS; i++) {
    const x = LEFT + (i / (COLUMNS - 1)) * (RIGHT - LEFT);
    const detail = rough(x / 14) * 5 + rough(x / 4) * 1.6;
    const near = heightAt(GOURAYA, x), far = heightAt(FAR, x);
    // The rock flattens out where it meets the sea.
    const heights = [
      Math.max(near + detail * Math.min(1, near / 60), heightAt(FORT, x)),
      far + detail * 0.6 * Math.min(1, far / 40),
    ];
    heights.forEach((h, k) => {
      const value = Math.round((Math.max(0, Math.min(TALLEST, h)) / TALLEST) * 65535);
      data[i * 4 + k * 2] = value >> 8;
      data[i * 4 + k * 2 + 1] = value & 255;
    });
  }
  return data;
}

const CORNERS = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]];

function lights() {
  const roll = random(16);
  return new Float32Array(
    townWindows(WINDOWS).flatMap(([x, y]) => {
      const seed = roll();
      return [0, 1].flatMap((mirror) => CORNERS.flatMap((c) => [x, SEA - y, seed, mirror, ...c]));
    }),
  );
}

export function createBay(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const back = build(gl, backVertex, backFragment);
  const lamps = build(gl, lightVertex, lightFragment);
  const screen = surface(gl, canvas, false, 1.5);

  const cover = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cover);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const quads = gl.createBuffer(), quadData = lights();
  gl.bindBuffer(gl.ARRAY_BUFFER, quads);
  gl.bufferData(gl.ARRAY_BUFFER, quadData, gl.STATIC_DRAW);

  const ridge = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, ridge);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, COLUMNS, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, skyline());
  for (const [key, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ]) gl.texParameteri(gl.TEXTURE_2D, key, value);

  const draw = ({ time, glow, light, aim, rings }: Night, { scale, middle, horizon, sky }: Place, moving: boolean) => {
    if (moving) screen.watch();
    const { width, height } = screen;
    const unit = width / (canvas.width * scale); // units per canvas pixel
    const water = ((height - horizon) / height) * canvas.height;

    gl.disable(gl.BLEND);
    gl.useProgram(back.program);
    gl.uniform1f(back.u("u_time"), time);
    gl.uniform2f(back.u("u_aim"), aim[0], aim[1]);
    gl.uniform4f(back.u("u_frame"), unit, (middle / width) * canvas.width, water, horizon / scale);
    gl.uniform3f(back.u("u_sky"), ...sky);
    gl.uniform3f(back.u("u_glow"), glow[0], glow[1], glow[2]);
    gl.uniform3f(back.u("u_light"), light[0], light[1], light[2]);
    gl.uniform3fv(back.u("u_rings"), rings);
    gl.uniform1i(back.u("u_ridge"), 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, cover);
    const corner = back.at("a_corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disableVertexAttribArray(corner);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(lamps.program);
    gl.uniform1f(lamps.u("u_time"), time);
    gl.uniform2f(lamps.u("u_aim"), aim[0], aim[1]);
    gl.uniform4f(lamps.u("u_lens"), width / 2 / scale, height / 2 / scale, (horizon - height / 2) / scale, unit);
    gl.uniform1f(lamps.u("u_centre"), WIDTH / 2 + (width / 2 - middle) / scale);
    gl.bindBuffer(gl.ARRAY_BUFFER, quads);
    const lamp = lamps.at("a_light"), edge = lamps.at("a_corner");
    gl.enableVertexAttribArray(lamp);
    gl.enableVertexAttribArray(edge);
    gl.vertexAttribPointer(lamp, 4, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(edge, 2, gl.FLOAT, false, 24, 16);
    gl.drawArrays(gl.TRIANGLES, 0, quadData.length / 6);
    gl.disableVertexAttribArray(lamp);
    gl.disableVertexAttribArray(edge);
  };

  return {
    resize: screen.resize,
    draw,
    dispose: () => {
      gl.deleteBuffer(cover);
      gl.deleteBuffer(quads);
      gl.deleteTexture(ridge);
      gl.deleteProgram(back.program);
      gl.deleteProgram(lamps.program);
    },
  };
}
