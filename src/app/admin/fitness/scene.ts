// Draws the splash panel with raw WebGL 2: a rooftop court above the bay of Algiers
// at sunset, and the player from player.ts. Every body part is one stretched pair of
// spheres, drawn together in a single call: once inside out and a little larger for
// the ink line, then in two flat tones with halftone dots between them.

import { build, surface } from "@/components/reel-gl";
import {
  add, BALL, blendPose, COLOR, cross, dot, drawHoop, drawPlayer, mixV, moves, PART, span, stances, sub, unit,
  type Beat, type Camera, type Limb, type Moment, type Move, type Stance, type V, type View,
} from "./player";

export interface Splash {
  stance: (name: Stance) => void;
  play: (move: Move) => void;
  dispose: () => void;
}

const MAX = 420;
const FLOATS = 16;
const STREAK = 12;

/** Shared by both fragment shaders: the panel's slanted edges, dots, and the ink-only frame. */
const common = `
uniform vec4 u_edges;
uniform vec2 u_size;
uniform float u_px, u_stark;
const vec3 INK = vec3(.086, .063, .235);
const vec3 PAPER = vec3(1., .965, .87);
void panel() {
  vec2 s = gl_FragCoord.xy / u_size;
  float gap = 4. * u_px / u_size.x;
  float l = mix(u_edges.x, u_edges.y, s.y), r = mix(u_edges.z, u_edges.w, s.y);
  if ((l > .001 && s.x < l + gap) || (r < .999 && s.x > r - gap)) discard;
}
/* 1 inside a dot. The dots grow with tone, from 0 to 1. */
float dots(float tone, float size) {
  vec2 g = mat2(.7071, .7071, -.7071, .7071) * gl_FragCoord.xy / (size * u_px);
  float d = length(fract(g) - .5), r = sqrt(clamp(tone, 0., 1.)) * .72;
  float w = .7 / (size * u_px);
  return smoothstep(r + w, r - w, d);
}
vec3 finish(vec3 c) {
  float l = dot(c, vec3(.3, .55, .15));
  return mix(c, mix(INK, PAPER, step(.46, l)), u_stark);
}`;

const limbVertex = `#version 300 es
layout(location = 0) in vec4 a_dir;
layout(location = 1) in vec4 a_a;
layout(location = 2) in vec4 a_b;
layout(location = 3) in vec4 a_side;
layout(location = 4) in vec4 a_look;
uniform mat4 u_view;
uniform vec3 u_eye, u_light;
uniform float u_ink, u_shadow;
out vec3 v_p, v_n, v_dir;
out float v_h;
flat out vec4 v_look;
void main() {
  vec3 axis = normalize(a_b.xyz - a_a.xyz);
  vec3 x = normalize(a_side.xyz - axis * dot(a_side.xyz, axis));
  vec3 y = cross(axis, x);
  float wide = a_side.w, end = a_dir.w, r = mix(a_a.w, a_b.w, end);
  /* Shorts end in a flat hem. */
  float cap = a_look.w > 3.5 && a_look.w < 4.5 && end > .5 ? .12 : 1.;
  vec3 p = mix(a_a.xyz, a_b.xyz, end) + (x * a_dir.x * wide + y * a_dir.y + axis * a_dir.z * cap) * r;
  vec3 n = normalize(x * a_dir.x / wide + y * a_dir.y + axis * a_dir.z);
  if (u_ink > 0. && (a_look.w < 4.5 || a_look.w > 5.5))
    p += n * u_ink * distance(p, u_eye) * mix(.65, 1.75, smoothstep(.5, -.7, dot(n, u_light)));
  if (u_shadow > 0.) { p -= u_light * (p.y / u_light.y); p.y = .004; }
  v_p = p; v_n = n; v_dir = a_dir.xyz; v_look = a_look;
  v_h = dot(p - a_a.xyz, axis) / distance(a_a.xyz, a_b.xyz);
  gl_Position = u_view * vec4(p, 1.);
}`;

const limbFragment = `#version 300 es
precision highp float;
in vec3 v_p, v_n, v_dir;
in float v_h;
flat in vec4 v_look;
uniform vec3 u_light, u_eye, u_head, u_left, u_up, u_front;
uniform float u_ink, u_shadow, u_shout, u_blink;
uniform sampler2D u_shirt;
out vec4 o_color;
${common}
float edge(float d) { float w = fwidth(d); return smoothstep(w, -w, d); }
void main() {
  panel();
  if (u_shadow > 0.) { o_color = vec4(finish(vec3(.14, .1, .36)), 1.); return; }
  if (u_ink > 0.) { o_color = vec4(INK, 1.); return; }
  float part = v_look.w;
  vec3 c = v_look.rgb;
  if (part > 4.5 && part < 5.5) { o_color = vec4(finish(c), 1.); return; }
  vec3 n = normalize(v_n);
  float light = dot(n, u_light), line = 0.;
  const vec3 TRIM = vec3(1., .953, .84), BAND = vec3(1., .753, .18), HAIR = vec3(.133, .086, .259);

  if (part > .5 && part < 1.5) {
    vec2 at = vec2(v_dir.y < 0. ? .25 + v_dir.x * .235 : .75 - v_dir.x * .235, 1. - clamp((v_h + .12) / 1.42, 0., 1.));
    vec4 print = texture(u_shirt, at);
    c = mix(c, print.rgb, print.a);
    float seam = abs(abs(v_dir.x) - .93);
    c = mix(c, TRIM, edge(seam - .045));
  } else if (part > 1.5 && part < 2.5) {
    vec3 d = v_p - u_head;
    vec3 q = vec3(dot(d, u_left), dot(d, u_up), dot(d, u_front)) / .108;
    if (q.z > 0.) {
      float s = sign(q.x);
      vec2 e = vec2(abs(q.x) - .4, q.y + .03);
      float open = mix(1., .12, u_blink) * mix(1., .8, u_shout);
      float top = (.15 - e.x * e.x * 2.6 + e.x * .22) * open, low = -.1 + e.x * e.x * 1.6;
      float eye = max(max(e.y - top, low - e.y), abs(e.x) - .235);
      c = mix(c, vec3(1.), edge(eye));
      vec2 iris = vec2(q.x - s * .4 - .03, e.y - .01);
      c = mix(c, INK, edge(max(length(iris * vec2(1., .8)) - .1, eye)));
      c = mix(c, vec3(1.), edge(max(length(iris - vec2(.035, .05)) - .032, eye)));
      line = max(line, edge(max(abs(e.y - top) - .032 - e.x * .05, abs(e.x) - .25)));
      line = max(line, edge(max(abs(e.y - low) - .012, abs(e.x - .08) - .12)));
      float brow = e.y - .3 - e.x * mix(.35, .62, u_shout) + e.x * e.x * .7;
      line = max(line, edge(max(abs(brow) - .052 + e.x * .06, abs(e.x + .01) - .27)));
      line = max(line, edge(max(abs(q.x - .07 - (q.y + .3) * -.25) - .016, abs(q.y + .24) - .12)));
      vec2 m = vec2(q.x - .02, q.y + .56);
      line = max(line, (1. - u_shout) * edge(max(abs(m.y - m.x * .12 + m.x * m.x * .5) - .022, abs(m.x) - .2)));
      float shout = length(m / vec2(.25, .19)) - 1.;
      float in_ = u_shout * edge(shout * .2);
      c = mix(c, vec3(.55, .1, .16), in_);
      c = mix(c, vec3(1.), in_ * edge(abs(m.y - .13) - .055));
      line = max(line, u_shout * edge(abs(shout * .2) - .02));
    }
    if (q.y > .72 || (q.z < -.05 && q.y > -.35) || (q.z < .3 && q.y > .08)) c = HAIR;
    float band = abs(q.y - .6) - .15;
    c = mix(c, BAND, edge(band));
    line = max(line, edge(abs(band) - .02));
  } else if (part > 2.5 && part < 3.5) {
    float seam = min(min(abs(v_dir.x), abs(v_dir.z)), abs(abs(v_dir.y) - .66));
    line = edge(seam - .035);
  } else if (part > 3.5 && part < 4.5) {
    c = mix(c, TRIM, max(edge(abs(abs(v_dir.x) - .96) - .06), edge(.93 - v_h)));
  } else if (part > 5.5 && part < 6.5) {
    c = mix(c, vec3(.07, .69, .627), edge(abs(v_h - .45) - .11));
    c = mix(c, vec3(1., .31, .11), edge(v_dir.y + .5));
  } else if (part > 6.5) {
    c = mix(c, TRIM, edge(.62 - v_h));
  }

  /* Two tones, and dots where they meet. A warm edge from the sun behind. */
  vec3 dark = c * vec3(.56, .43, .66) + vec3(.02, .0, .07);
  float tone = smoothstep(.34, -.28, light);
  vec3 lit = mix(c, dark, tone > .97 ? 1. : dots(tone, 5.) * step(.02, tone));
  float rim = 1. - max(0., dot(n, normalize(u_eye - v_p)));
  lit = mix(lit, vec3(1., .82, .5), smoothstep(.66, .74, rim * smoothstep(-.2, .5, dot(n, normalize(vec3(.75, .35, -.6))))));
  o_color = vec4(finish(mix(lit, INK, line)), 1.);
}`;

const skyVertex = `#version 300 es
in vec2 a_at;
void main() { gl_Position = vec4(a_at, 0., 1.); }`;

/** Everything behind the player, worked out from the direction of each pixel. */
const skyFragment = `#version 300 es
precision highp float;
uniform vec3 u_eye, u_x, u_y, u_z;
uniform vec2 u_tan;
uniform float u_time, u_burst;
out vec4 o_color;
${common}
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float rule(float d, float w) { float f = fwidth(d); return smoothstep(w + f, w - f, abs(d)); }
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return max(d.x, d.y); }
vec3 court(vec3 p) {
  vec2 q = vec2(p.x, p.z + 4.78);
  vec3 c = vec3(.36, .3, .7);
  float out_ = max(abs(q.x) - 7.5, max(-q.y - .55, q.y - 14.));
  c = mix(c, vec3(.93, .56, .4), smoothstep(-.02, .02, out_));
  c = mix(c, vec3(.96, .42, .27), step(box(q - vec2(0., 2.6), vec2(2.45, 3.2)), 0.));
  float l = rule(out_, .035);
  l = max(l, rule(box(q - vec2(0., 2.6), vec2(2.45, 3.2)), .03));
  float ft = length(q - vec2(0., 5.8)) - 1.8;
  l = max(l, rule(ft, .03));
  l = max(l, rule(q.y < 1.2 ? abs(q.x) - 6.6 : length(q - vec2(0., .38)) - 6.75, .03));
  c = mix(c, PAPER, l);
  /* Sun on the paint, in dots that fade towards the camera. */
  float shine = smoothstep(9., -2., p.z) * smoothstep(5., 0., abs(p.x - 1.5 - p.z * .3)) * .5;
  return mix(c, min(c * 1.25 + vec3(.16, .1, .02), 1.), dots(shine, 7.));
}
vec3 sky(vec3 d) {
  float az = atan(d.x, -d.z), el = d.y / length(d.xz);
  vec3 high = vec3(.31, .27, .66), mid = vec3(.98, .47, .42), low = vec3(1., .77, .4);
  vec3 c = mix(low, mid, dots(smoothstep(.04, .42, el), 9.));
  c = mix(c, high, dots(smoothstep(.36, 1.05, el), 9.));
  /* The sun, low over the water. */
  vec2 s = vec2(az - .3, el - .17);
  float sun = length(s) - .105;
  c = mix(c, vec3(1., .93, .72), dots(smoothstep(.16, 0., sun) * .55, 9.));
  c = mix(c, vec3(1., .97, .85), smoothstep(.003, -.003, sun));
  /* Clouds with an ink line, drifting. */
  for (int i = 0; i < 7; i++) {
    float k = float(i), at = mod(k * .93 + u_time * .006 + hash(k) * .4, 6.4) - 3.2, y = .3 + hash(k + 9.) * .42, w = .14 + hash(k + 4.) * .12;
    float cloud = 9.;
    for (int j = 0; j < 4; j++) {
      float m = float(j) - 1.5;
      cloud = min(cloud, length(vec2(az - at - m * w * .62, (el - y) * 1.15)) - w * (.5 - abs(m) * .12 + hash(k * 5. + float(j)) * .1));
    }
    cloud = max(cloud, y - el - w * .16);
    vec3 body = mix(PAPER, vec3(1., .7, .55), dots(smoothstep(y + w * .4, y - w * .15, el), 6.));
    c = mix(c, body, smoothstep(.003, -.003, cloud));
    c = mix(c, INK, smoothstep(.0055, .002, abs(cloud)));
  }
  /* The bay, then the white city stacked up on both sides of it. */
  float sea = el - .035;
  if (sea < 0.) {
    float far = -sea * 24.;
    c = mix(vec3(.13, .5, .62), vec3(.09, .3, .52), dots(far * 1.6, 5.));
    float glint = step(.62, sin(el * 1500. + sin(az * 60. + u_time) * 1.5)) * step(.45, hash(floor(az * 40.) + floor(el * 230.) * 7. + floor(u_time * 1.5)));
    c = mix(c, vec3(1., .85, .55), glint * smoothstep(.3, .05, abs(az - .3)));
    c = mix(c, INK, smoothstep(-.004, -.001, sea));
  }
  for (int row = 0; row < 6; row++) {
    float r = float(row), wide = .058 + r * .004, cell = floor(az / wide + r * .37), x = fract(az / wide + r * .37);
    float hill = smoothstep(.2, 1.1, abs(az - .3)) * (.24 - r * .06);
    float tall = abs(az - .3) < .22 ? -9. : hill + .05 * hash(cell + r * 31.) + .01;
    float top = el - tall;
    if (top < 0.) {
      float shade = step(.62, x);
      vec3 wall = mix(vec3(1., .94, .85), vec3(.98, .76, .62), hash(cell * 3. + r));
      c = mix(wall, wall * vec3(.66, .52, .72), shade);
      vec2 w = vec2(fract(x * 3.) - .5, fract(top * 26.) - .5);
      if (hash(floor(x * 3.) + cell * 7. + floor(top * 26.) * 13.) > .45 && top < -.012) c = mix(c, INK, step(box(w, vec2(.17, .24)), 0.) * .85);
      c = mix(c, INK, max(smoothstep(-.0045, -.002, top), step(min(x, 1. - x), .025)));
    }
  }
  return c;
}
void main() {
  panel();
  vec2 lo = u_edges.xz, uv = gl_FragCoord.xy / u_size;
  vec2 mid = vec2((u_edges.x + u_edges.y + u_edges.z + u_edges.w) * .25, .5);
  float wide = max(.001, (u_edges.z - u_edges.x + u_edges.w - u_edges.y) * .5);
  vec2 s = vec2((uv.x - mid.x) / wide, uv.y - .5) * 2.;
  vec3 d = normalize(u_z + u_x * s.x * u_tan.x + u_y * s.y * u_tan.y);
  vec3 c = sky(d);
  if (d.y < 0.) {
    vec3 p = u_eye + d * (-u_eye.y / d.y);
    if (max(abs(p.x) - 9.5, max(-p.z - 7.6, p.z - 12.)) < 0.) c = court(p);
  }
  /* The parapet at the edge of the roof. */
  if (d.z < 0.) {
    vec3 p = u_eye + d * ((-7.6 - u_eye.z) / d.z);
    if (p.y > 0. && p.y < .8) {
      c = mix(vec3(1., .9, .78), vec3(.8, .55, .62), dots(smoothstep(.75, .0, p.y), 6.));
      c = mix(c, INK, max(rule(p.y - .79, .014), max(rule(p.y - .64, .008), rule(p.y, .02))));
    }
  }
  if (u_burst > 0.) {
    vec2 q = s * vec2(u_tan.x / u_tan.y, 1.);
    float a = atan(q.y, q.x) * 26., cell = floor(a), t = floor(u_time * 14.);
    float n = hash(cell + t * 3.7), x = abs(fract(a) - .5), r = length(q);
    float start = mix(.42, 1.15, n);
    float beam = step(x, .5 * clamp((r - start) * 1.1, 0., 1.)) * step(.22, n) * step(start, r);
    vec3 lines = mix(vec3(1., .8, .3), vec3(1., .39, .15), dots(smoothstep(.35, 1.7, r), 9.));
    lines = mix(lines, mix(INK, PAPER, step(.72, hash(cell * 1.7 + t))), beam);
    float on = smoothstep(1. - u_burst, 1.25 - u_burst, r * .55 + .28 * u_burst + (u_burst > .75 ? 1. : 0.));
    c = mix(c, lines, u_burst > .75 ? 1. : max(beam, 0.) * on);
  }
  o_color = vec4(finish(c), 1.);
}`;

/** Unit spheres cut at the middle: the two halves go to the two ends of a limb. */
function sphere(): { points: Float32Array; order: Uint16Array } {
  const across = 22, rows = 7;
  const points: number[] = [], order: number[] = [];
  for (const end of [0, 1])
    for (let j = 0; j <= rows; j++) {
      const lat = ((end ? j : j - rows) / rows) * (Math.PI / 2);
      for (let i = 0; i <= across; i++) {
        const lon = (i / across) * Math.PI * 2;
        points.push(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat), end);
      }
    }
  for (let j = 0; j < rows * 2 + 1; j++)
    for (let i = 0; i < across; i++) {
      const k = j * (across + 1) + i, up = k + across + 1;
      order.push(k, k + 1, up, up, k + 1, up + 1);
    }
  return { points: new Float32Array(points), order: new Uint16Array(order) };
}

/** The front and the back of the shirt, side by side, in the page's own lettering. */
function shirt(font: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ink = canvas.getContext("2d")!;
  ink.textAlign = "center";
  ink.lineJoin = "round";
  const write = (text: string, x: number, y: number, size: number, wide: number) => {
    ink.font = `${size}px ${font}, Impact, sans-serif`;
    ink.lineWidth = size * 0.13;
    ink.strokeStyle = "#16103c";
    ink.fillStyle = "#fff3d6";
    ink.strokeText(text, x, y, wide);
    ink.fillText(text, x, y, wide);
  };
  write("SIROCCO", 256, 190, 74, 236);
  write("16", 256, 362, 178, 230);
  write("OUSS", 768, 175, 74, 260);
  write("16", 768, 375, 215, 300);
  return canvas;
}

interface Lens {
  view: Float32Array;
  x: V;
  y: V;
  z: V;
  tan: [number, number];
}
function lens({ eye, at, half, roll = 0 }: Camera, aspect: number): Lens {
  const z = unit(sub(at, eye));
  const flat = unit(cross(z, [0, 1, 0]));
  const tall = cross(flat, z);
  const c = Math.cos(roll), s = Math.sin(roll);
  const x = add([flat[0] * c, flat[1] * c, flat[2] * c], tall, s);
  const y = cross(x, z);
  const far = Math.hypot(...sub(at, eye));
  const ty = Math.max(half[1], half[0] / aspect) / far, tx = ty * aspect;
  const near = 0.08, end = 60, a = -(end + near) / (end - near), b = (-2 * end * near) / (end - near);
  const view = new Float32Array(16);
  const ex = -dot(x, eye), ey = -dot(y, eye), ez = dot(z, eye);
  for (let i = 0; i < 3; i++) {
    view[i * 4] = x[i] / tx;
    view[i * 4 + 1] = y[i] / ty;
    view[i * 4 + 2] = -z[i] * a;
    view[i * 4 + 3] = z[i];
  }
  view.set([ex / tx, ey / ty, ez * a + b, -ez], 12);
  return { view, x, y, z, tan: [tx, ty] };
}

const blendCamera = (a: Camera, b: Camera, t: number): Camera => ({
  eye: mixV(a.eye, b.eye, t),
  at: mixV(a.at, b.at, t),
  half: [a.half[0] + (b.half[0] - a.half[0]) * t, a.half[1] + (b.half[1] - a.half[1]) * t],
  roll: (a.roll ?? 0) + ((b.roll ?? 0) - (a.roll ?? 0)) * t,
});

/** From the camera's side of the court, so no one is ever drawn in full shade. */
const LIGHT = { front: unit([-0.55, 0.9, 0.75]), back: unit([0.6, 0.9, -0.7]) };

/** Null where WebGL 2 is missing: the panel then shows its painted sky (fitness.css). */
export function createSplash(canvas: HTMLCanvasElement, first: Stance, heard: (beat: Beat) => void): Splash | null {
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!context) return null;
  const gl = context;
  const old = gl as unknown as WebGLRenderingContext; // the shared helpers are typed for WebGL 1
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const font = getComputedStyle(canvas).getPropertyValue("--fit-display") || "Impact";

  const compile = () => {
    const limbs = build(old, limbVertex, limbFragment);
    const sky = build(old, skyVertex, skyFragment);
    const mesh = sphere();
    const buffers = Array.from({ length: 4 }, () => gl.createBuffer());
    const [points, order, instances, corners] = buffers;
    const body = gl.createVertexArray();
    gl.bindVertexArray(body);
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.points, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.order, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    gl.bufferData(gl.ARRAY_BUFFER, MAX * FLOATS * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(i + 1, 1);
    }
    const screen = gl.createVertexArray();
    gl.bindVertexArray(screen);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(sky.at("a_at"));
    gl.vertexAttribPointer(sky.at("a_at"), 2, gl.FLOAT, false, 0, 0);
    const print = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, print);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shirt(font));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return { limbs, sky, body, screen, print, buffers, count: mesh.order.length };
  };
  let kit: ReturnType<typeof compile>;
  try {
    kit = compile();
  } catch {
    return null; // The context was lost while the shaders were being built.
  }
  const size = surface(old, canvas, canvas.clientWidth < 560);

  // ── what is going on ──
  let stance = first;
  let move: { name: Move; at: number; told: boolean } | null = null;
  let clock = 0;
  let last: Moment = stances[first](0);
  /** What a change starts from, and how long it takes to be left behind. */
  let left: { moment: Moment; at: number; seconds: number } | null = null;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const trail: V[] = [];

  const now = (): Moment => {
    const playing = move && moves[move.name];
    const next = playing ? playing.play(clock - move!.at) : stances[stance](clock);
    if (!left) return next;
    const k = span(clock, left.at, left.at + left.seconds);
    if (k >= 1) {
      left = null;
      return next;
    }
    const from = left.moment;
    // A move cuts to its own camera, as from one panel to the next.
    const views = playing || next.views.length > 1 ? next.views : [{ ...next.views[0], camera: blendCamera(from.views[0].camera, next.views[0].camera, k) }];
    return {
      ...next, views,
      root: { at: mixV(from.root.at, next.root.at, k), yaw: from.root.yaw + (next.root.yaw - from.root.yaw) * k },
      pose: blendPose(from.pose, next.pose, k),
      ball: mixV(from.ball, next.ball, k),
    };
  };

  const data = new Float32Array(MAX * FLOATS);
  let used = 0;
  const limb: Limb = (a, b, ra, rb, color, part = PART.plain, side, wide = 1) => {
    if (used >= MAX) return;
    const axis = sub(b, a);
    // Any direction off the limb will do when none is asked for.
    const x = side ?? (Math.abs(axis[1]) > Math.abs(axis[0]) + Math.abs(axis[2]) ? [1, 0, 0.01] : [0, 1, 0.01]);
    data.set([...a, ra, ...b, rb, ...x, wide, ...color, part], used++ * FLOATS);
  };

  const draw = (moment: Moment) => {
    used = 0;
    const head = drawPlayer(moment.root, moment.pose, moment.ball, limb);
    const turn = (moment.spin ?? 0) * Math.PI * 2;
    const spun: V = stance === "spin" && !move ? [0.12, 1, 0] : unit([Math.cos(moment.root.yaw), 0.3, -Math.sin(moment.root.yaw)]);
    const around = unit(cross(spun, [0.3, 0.1, 1]));
    const other = cross(spun, around);
    const side = add([around[0] * Math.cos(turn), around[1] * Math.cos(turn), around[2] * Math.cos(turn)], other, Math.sin(turn));
    const { ball } = moment;
    limb(add(ball, spun, -0.0005), add(ball, spun, 0.0005), BALL, BALL, COLOR.ball, PART.ball, side);
    drawHoop(clock, moment.net ?? 0, limb);
    if (moment.streak) trail.unshift(ball);
    else trail.length = 0;
    trail.length = Math.min(trail.length, STREAK);
    for (let i = 1; i < trail.length; i++) {
      const thin = (k: number) => BALL * 0.8 * (1 - k / STREAK);
      limb(trail[i], trail[i - 1], thin(i), thin(i - 1), i % 2 ? COLOR.band : COLOR.rim, PART.flat);
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, kit.buffers[2]);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, used * FLOATS));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.086, 0.063, 0.235, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const view of moment.views) panel(view, moment, head);
  };

  function panel({ camera, edges = [0, 0, 1, 1], burst = 0 }: View, moment: Moment, head: ReturnType<typeof drawPlayer>) {
    const wide = Math.max(0.05, (edges[2] - edges[0] + edges[3] - edges[1]) / 2);
    const middle = (edges[0] + edges[1] + edges[2] + edges[3]) / 4;
    const { width, height } = canvas;
    const shifted: Camera = move ? camera : { ...camera, eye: add(camera.eye, [pointer.sx * 0.22, pointer.sy * 0.12, 0]) };
    const l = lens(shifted, (width * wide) / height);
    // The panel's own middle, wherever it is on the canvas. Its edges are cut in the shader.
    gl.viewport(Math.round((middle - wide / 2) * width), 0, Math.round(wide * width), height);
    const shared = (p: typeof kit.limbs) => {
      gl.useProgram(p.program);
      gl.uniform4f(p.u("u_edges"), ...edges);
      gl.uniform2f(p.u("u_size"), width, height);
      gl.uniform1f(p.u("u_px"), size.dpr);
      gl.uniform1f(p.u("u_stark"), moment.stark ? 1 : 0);
      gl.uniform3f(p.u("u_eye"), ...shifted.eye);
    };
    const { sky, limbs } = kit;
    gl.viewport(0, 0, width, height);
    shared(sky);
    gl.uniform3f(sky.u("u_x"), ...l.x);
    gl.uniform3f(sky.u("u_y"), ...l.y);
    gl.uniform3f(sky.u("u_z"), ...l.z);
    gl.uniform2f(sky.u("u_tan"), ...l.tan);
    gl.uniform1f(sky.u("u_time"), clock);
    gl.uniform1f(sky.u("u_burst"), burst);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(kit.screen);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.viewport(Math.round((middle - wide / 2) * width), 0, Math.round(wide * width), height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    shared(limbs);
    gl.uniformMatrix4fv(limbs.u("u_view"), false, l.view);
    gl.uniform3f(limbs.u("u_light"), ...(camera.eye[2] < camera.at[2] - 0.6 ? LIGHT.back : LIGHT.front));
    gl.uniform3f(limbs.u("u_head"), ...head.center);
    gl.uniform3f(limbs.u("u_left"), ...head.left);
    gl.uniform3f(limbs.u("u_up"), ...head.up);
    gl.uniform3f(limbs.u("u_front"), ...head.front);
    gl.uniform1f(limbs.u("u_shout"), Math.min(1, moment.pose.toes[2]));
    gl.uniform1f(limbs.u("u_blink"), !move && clock % 3.7 < 0.11 ? 1 : 0);
    gl.bindVertexArray(kit.body);
    const pass = (ink: number, shadow: number, cull: number) => {
      gl.uniform1f(limbs.u("u_ink"), ink);
      gl.uniform1f(limbs.u("u_shadow"), shadow);
      gl.cullFace(cull);
      gl.drawElementsInstanced(gl.TRIANGLES, kit.count, gl.UNSIGNED_SHORT, 0, used);
    };
    if (burst < 0.75) pass(0, 1, gl.BACK);
    pass(0, 0, gl.BACK);
    // About two and a half pixels wide at any distance.
    pass((l.tan[1] * 2 * 2.1) / size.height, 0, gl.FRONT);
  }

  // ── running ──
  let frame = 0, before = 0, lost = false;
  const step = (time: number) => {
    frame = requestAnimationFrame(step);
    const dt = before ? Math.min(0.05, (time - before) / 1000) : 0.016;
    before = time;
    clock += dt;
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 5);
    pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 5);
    if (move) {
      const { beat, seconds } = moves[move.name];
      if (!move.told && clock - move.at >= beat.at) {
        move.told = true;
        heard(beat.name);
      }
      if (clock - move.at >= seconds) {
        // Moves end somewhere else on the court, so it cuts back instead of gliding there.
        const far = Math.hypot(last.root.at[0], last.root.at[2]) > 0.5 || move.name === "shot";
        left = far ? null : { moment: last, at: clock, seconds: 0.4 };
        move = null;
      }
    }
    last = now();
    draw(last);
    size.watch();
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    before = 0;
  };
  let seen = true;
  /** Runs while it can be seen; with reduced motion, one picture per change. */
  const wake = () => {
    if (lost || document.hidden || !seen) return stop();
    if (reduced.matches) {
      stop();
      move = null;
      left = null;
      draw((last = stances[stance](0.2)));
    } else if (!frame) frame = requestAnimationFrame(step);
  };

  const resized = new ResizeObserver(() => {
    size.resize();
    if (!lost && !document.hidden) draw(last);
  });
  resized.observe(canvas);
  const watched = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    wake();
  });
  watched.observe(canvas);
  const moved = (e: PointerEvent) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = 1 - (e.clientY / window.innerHeight) * 2;
  };
  const dropped = (e: Event) => {
    e.preventDefault();
    lost = true;
    stop();
  };
  const restored = () => {
    lost = false;
    kit = compile();
    wake();
  };
  window.addEventListener("pointermove", moved, { passive: true });
  document.addEventListener("visibilitychange", wake);
  reduced.addEventListener("change", wake);
  canvas.addEventListener("webglcontextlost", dropped);
  canvas.addEventListener("webglcontextrestored", restored);
  wake();

  return {
    stance(name) {
      if (name === stance) return;
      stance = name;
      if (!move) left = { moment: last, at: clock, seconds: 0.45 };
      wake();
    },
    play(name) {
      if (reduced.matches || lost) return;
      // A nod for one exercise never cuts off something bigger.
      if (move && name === "pump") return;
      move = { name, at: clock, told: false };
      left = { moment: last, at: clock, seconds: name === "dunk" ? 0.01 : 0.22 };
      wake();
    },
    dispose() {
      stop();
      resized.disconnect();
      watched.disconnect();
      window.removeEventListener("pointermove", moved);
      document.removeEventListener("visibilitychange", wake);
      reduced.removeEventListener("change", wake);
      canvas.removeEventListener("webglcontextlost", dropped);
      canvas.removeEventListener("webglcontextrestored", restored);
      for (const b of kit.buffers) gl.deleteBuffer(b);
      for (const v of [kit.body, kit.screen]) gl.deleteVertexArray(v);
      for (const p of [kit.limbs, kit.sky]) gl.deleteProgram(p.program);
      gl.deleteTexture(kit.print);
    },
  };
}
