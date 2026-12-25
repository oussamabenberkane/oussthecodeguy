// Draws the About section's lamplight scene with raw WebGL 2, on a transparent
// canvas over the section's own colour. Each frame: the things on the ledge are
// drawn as seen from several points of the bulb, which gives their shadows on the
// wall soft edges; then the wall and the ledge; then the things themselves.
//
// The light and the drawn surfaces follow scripts/about/still.mjs, which makes the
// still picture. Change them together.

import { EYE, LAMP_Z, LEDGE, THINGS, stage, type Stage, type Vec2 } from "./lamplight-plan";
import { build, surface } from "./reel-gl";
import { FLOATS, KIND, PARTS, buildThings, pose } from "./lamplight-shapes";

export type Lamplight = {
  /** `line` is where the wall meets the ledge, in CSS pixels from the canvas's top. */
  resize: (line: number, rtl: boolean, narrow: boolean) => Stage;
  draw: (lamp: Vec2, ages: ArrayLike<number>) => void;
  /** Call once a frame while something moves: gives up sharpness before smoothness. */
  watch: () => void;
  dispose: () => void;
};

/** The part of the wall's plane the shadows are kept for, in units: below y = 0 they lie on the ledge. */
const BELOW = 0.7, ABOVE = 3.3;
const f = (v: number) => v.toFixed(4);

const moved = `
layout(location = 0) in vec3 a_at;
layout(location = 1) in vec3 a_normal;
layout(location = 2) in vec3 a_colour;
layout(location = 3) in vec4 a_look; // kind, gloss, u, v
layout(location = 4) in float a_part;
uniform mat4 u_parts[${PARTS}];
uniform float u_strings[6];
uniform float u_net;
vec3 stand() {
  vec3 p = a_at;
  int kind = int(a_look.x + .5);
  if (kind >= ${KIND.string} && kind < ${KIND.net}) p.x += u_strings[kind - ${KIND.string}] * a_look.z;
  if (kind == ${KIND.net}) p.x += u_net * a_look.z;
  return (u_parts[int(a_part + .5)] * vec4(p, 1.)).xyz;
}`;

/** One copy of everything per point of the bulb; each copy marks its own channel. */
const castVertex = (samples: number) => `#version 300 es
precision highp float;
${moved}
uniform vec2 u_lamp;
uniform vec4 u_map; // scale and offset from the wall to the shadow texture
uniform vec2 u_texel;
flat out int v_copy;
void main() {
  vec3 p = stand();
  float s = float(gl_InstanceID) + .5, a = float(gl_InstanceID) * 2.39996;
  vec2 lamp = u_lamp + vec2(cos(a), sin(a)) * sqrt(s / ${f(samples)}) * .022;
  float w = max(${f(LAMP_Z)} - p.z, .02);
  vec2 wall = lamp * w + (p.xy - lamp) * ${f(LAMP_Z)};
  // Each copy also shifts by part of a pixel, so that sharp edges stay smooth.
  vec2 shift = (vec2(fract(s * .618), s / ${f(samples)}) - .5) * 2. * u_texel;
  gl_Position = vec4(wall * u_map.xy + (u_map.zw + shift) * w, 0., w);
  v_copy = gl_InstanceID;
}`;
const castFragment = (targets: number) => `#version 300 es
precision mediump float;
flat in int v_copy;
${Array.from({ length: targets }, (_, i) => `layout(location = ${i}) out vec4 o_${i};`).join("\n")}
void main() {
${Array.from({ length: targets }, (_, i) => `  o_${i} = vec4(equal(ivec4(v_copy), ivec4(0, 1, 2, 3) + ${i * 4}));`).join("\n")}
}`;

const cornerVertex = `#version 300 es
layout(location = 0) in vec2 a_corner;
void main() { gl_Position = vec4(a_corner, 0., 1.); }`;

/** Adds the copies up and smooths what is left of their steps, one direction at a time. */
const blurFragment = (targets: number) => `#version 300 es
precision highp float;
${Array.from({ length: targets }, (_, i) => `uniform sampler2D u_from_${i};`).join("\n")}
uniform vec2 u_step;
out vec4 o_colour;
void main() {
  float sum = 0.;
  for (int i = -3; i <= 3; i++) {
    vec2 uv = gl_FragCoord.xy / vec2(textureSize(u_from_0, 0)) + u_step * float(i);
    float copies = ${targets === 1
      ? "texture(u_from_0, uv).r"
      : `(${Array.from({ length: targets }, (_, i) => `dot(texture(u_from_${i}, uv), vec4(1.))`).join(" + ")}) / ${f(targets * 4)}`};
    sum += copies * exp(-float(i * i) / 3.4);
  }
  o_colour = vec4(sum / 3.249, 0., 0., 1.);
}`;

const light = `
uniform vec2 u_lamp;
const vec3 EYE = vec3(${EYE.map(f).join(", ")});
const vec3 LIGHT = vec3(1.5, .99, .57);
/* boost > 0 is for the ledge, which the light only grazes. */
vec3 shade(vec3 albedo, vec3 p, vec3 n, float gloss, float seen, float boost) {
  vec3 d = vec3(u_lamp, ${f(LAMP_Z)}) - p;
  float away = max(length(d), .001);
  vec3 l = d / away, v = normalize(EYE - p);
  if (dot(n, v) < 0.) n = -n;
  float facing = dot(n, l), fall = seen / (.45 + away * away * .55);
  float lit = (boost > 0. ? boost * sqrt(max(facing, 0.)) : max(0., (facing + .15) / 1.15)) * fall;
  float shine = pow(max(dot(n, normalize(l + v)), 0.), mix(12., 70., gloss)) * gloss * .8 * fall;
  float up = .55 + .45 * n.y, sky = max(0., dot(n, vec3(-.4, .7, .6))) * .55;
  return albedo * (vec3(.15, .085, .095) * up + vec3(.16, .13, .24) * sky + LIGHT * lit) + LIGHT * shine;
}
vec3 finish(vec3 c) { return pow(1. - exp(-1.35 * c), vec3(1. / 2.2)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }`;

const wallFragment = `#version 300 es
precision highp float;
${light}
uniform sampler2D u_shadow;
uniform vec4 u_map;
uniform vec4 u_frame; // units per pixel, half the width, the ledge's line, both in units; then the things' size
uniform vec4 u_spots[${THINGS.length}]; // x, z, and 1 where something needs the ledge darkened under it
out vec4 o_colour;
float covered(vec2 wall) {
  if (wall.y < ${f(0.02 - BELOW)} || wall.y > ${f(ABOVE - 0.02)}) return 0.;
  return texture(u_shadow, (wall * u_map.xy + u_map.zw) * .5 + .5).r;
}
void main() {
  float px = u_frame.x;
  vec2 w = gl_FragCoord.xy * px - vec2(u_frame.y, u_frame.z);
  const vec3 WOOD = vec3(.148, .043, .0152);
  const float FRONT = ${f(EYE[1] - (EYE[1] * EYE[2]) / (EYE[2] - LEDGE.depth))};
  const float UNDER = ${f(EYE[1] - ((EYE[1] + LEDGE.edge) * EYE[2]) / (EYE[2] - LEDGE.depth))};

  // The wall is the page itself: only light and shadow are laid on it.
  vec2 out_ = (w - u_lamp) / (u_frame.y * .78);
  float glow = exp(-dot(out_, out_)), dark = covered(w);
  float a = .4 * glow * (1. - dark), b = .66 * sqrt(glow) * dark;
  vec4 colour = vec4(vec3(1., .55, .42) * a + vec3(.05, .018, .03) * b, a + b);
  // A little noise, or the wide soft light shows rings.
  colour.rgb += (hash(gl_FragCoord.xy) - .5) / 255. * smoothstep(0., .02, colour.a);
  colour.rgb = clamp(colour.rgb, 0., colour.a);

  if (w.y < px) {
    float y = min(w.y, 0.), z = min(EYE.z * y / (y - EYE.y), ${f(LEDGE.depth)});
    float x = w.x * (EYE.z - z) / EYE.z, rest = 1.;
    float grow = ${f(LAMP_Z)} / max(${f(LAMP_Z)} - z, .03);
    float under = covered(vec2(u_lamp.x + (x - u_lamp.x) * grow, u_lamp.y - u_lamp.y * grow)) * step(z, ${f(LAMP_Z - 0.03)});
    for (int i = 0; i < ${THINGS.length}; i++) {
      vec2 d = (vec2(x, z) - u_spots[i].xy) / (vec2(.34, .24) * u_frame.w);
      rest *= 1. - .45 * u_spots[i].z * exp(-dot(d, d) * 1.6);
    }
    float grain = .88 + .12 * sin(z * 55. + sin(x * 2.3) * 2.5 + sin(x * .7) * 5.);
    vec3 top = finish(shade(WOOD * grain * rest, vec3(x, 0., z), vec3(0., 1., 0.), .25, 1. - under, .75));
    float t = clamp((w.y - UNDER) / (FRONT - UNDER), 0., 1.);
    float fx = w.x * ${f((EYE[2] - LEDGE.depth) / EYE[2])};
    vec3 front = finish(shade(WOOD * (.7 + .3 * t), vec3(fx, -.05, ${f(LEDGE.depth)}), vec3(0., 0., 1.), .1, 0., 0.));
    front += smoothstep(.93, 1., t) * .12;
    vec4 ledge = vec4(mix(front, top, smoothstep(-.5, .5, (w.y - FRONT) / px)), 1.) * smoothstep(-.5, .5, (w.y - UNDER) / px);
    // Below the ledge there is nothing: the page shows.
    colour = mix(ledge, colour, smoothstep(-.5, .5, w.y / px));
  }
  o_colour = colour;
}`;

const thingVertex = `#version 300 es
precision highp float;
${moved}
uniform vec4 u_view; // scale and offset from the wall to the screen
out vec3 v_at, v_normal, v_colour;
out vec2 v_uv;
flat out vec2 v_look;
void main() {
  vec3 p = stand();
  v_at = p;
  v_normal = mat3(u_parts[int(a_part + .5)]) * a_normal;
  v_colour = a_colour;
  v_uv = a_look.zw;
  v_look = a_look.xy;
  float w = ${f(EYE[2])} - p.z;
  vec2 wall = vec2(${f(EYE[0])}, ${f(EYE[1])}) * w + (p.xy - vec2(${f(EYE[0])}, ${f(EYE[1])})) * ${f(EYE[2])};
  // Depth runs from w = 7.4, in front of the ledge, to 9.2, behind the wall.
  gl_Position = vec4(wall * u_view.xy + u_view.zw * w, 9.2222 * w - 75.6444, w);
}`;

const thingFragment = `#version 300 es
precision highp float;
in vec3 v_at, v_normal, v_colour;
in vec2 v_uv;
flat in vec2 v_look;
uniform float u_typed, u_drawn;
uniform vec4 u_buttons;
out vec4 o_colour;
${light}

vec3 code(vec2 uv) {
  const vec3 BACK = vec3(.012, .02, .045);
  float insets[9] = float[9](.06, .13, .2, .2, .13, .13, .2, .13, .06);
  float row = clamp(floor((1. - uv.y) * 9.), 0., 8.), y = fract((1. - uv.y) * 9.);
  float soft = max(fwidth(uv.y) * 9., .001), wide = max(fwidth(uv.x), .0005);
  float x = uv.x - insets[int(row)], typing = u_typed * 9. - row;
  float done = clamp(typing, 0., 1.) * (.22 + .5 * hash(vec2(row, 3.)));
  float word = x * 11. + hash(vec2(row, 7.)) * 3.;
  float pick = floor(hash(vec2(floor(word), row)) * 4.);
  vec3 ink = pick < 1. ? vec3(.6, .62, .7) : pick < 2. ? vec3(.75, .28, .12) : pick < 3. ? vec3(.16, .5, .55) : vec3(.72, .5, .16);
  float band = smoothstep(.32 - soft, .32 + soft, y) * (1. - smoothstep(.68 - soft, .68 + soft, y));
  float gap = fract(word), run = smoothstep(-wide, wide, x) * (1. - smoothstep(done - wide, done + wide, x)) * (1. - smoothstep(.86 - wide * 11., .86 + wide * 11., gap));
  vec3 colour = mix(BACK, ink, band * run);
  float here = (typing > 0. && (typing < 1. || row > 7.5)) ? 1. : 0.;
  float caret = smoothstep(-wide, wide, x - done) * (1. - smoothstep(-wide, wide, x - done - .016)) * smoothstep(.22 - soft, .22 + soft, y) * (1. - smoothstep(.78 - soft, .78 + soft, y));
  return mix(colour, vec3(.5, .9, .12), caret * here);
}

float route(float x) { return .34 + .2 * sin((x - .16) * 7.2) + (x - .16) * .38; }
float slope(float x) { return 1.44 * cos((x - .16) * 7.2) + .38; }
float ring(vec2 p) { return abs(length(p) - .062); }
float tick(vec2 p) {
  vec2 q = abs(vec2(p.x + p.y, p.x - p.y)) * .7071;
  return max(min(q.x, q.y), max(q.x, q.y) - .07);
}
float chalk(vec2 uv) {
  vec2 p = vec2(uv.x * 1.434, uv.y);
  float d = min(min(ring(p - vec2(.16, .24)), ring(p - vec2(.5, .2))), min(tick(p - vec2(.44, .76)), tick(p - vec2(.86, .36))));
  if (u_drawn > 0.) {
    float end = mix(.24, 1.12, u_drawn);
    if (p.x > .24 && p.x < end) d = min(d, abs(p.y - route(p.x)) / length(vec2(1., slope(p.x))));
    vec2 way = normalize(vec2(1., slope(end))), e = p - vec2(end, route(end));
    float along = dot(e, way), across = abs(e.y * way.x - e.x * way.y);
    d = min(d, max(abs(across + along * .8) * .78, max(-along - .08, along)));
  }
  float soft = max(fwidth(uv.y), .005);
  return 1. - smoothstep(.012 - soft, .012 + soft, d);
}

void main() {
  int kind = int(v_look.x + .5);
  vec3 colour = v_colour;
  if (kind == ${KIND.glow}) { o_colour = vec4(1., .93, .76, 1.); return; }
  if (kind == ${KIND.screen}) { o_colour = vec4(finish(code(v_uv) * 1.5), 1.); return; }
  if (kind == ${KIND.board}) colour = mix(colour, vec3(.8, .76, .64), chalk(v_uv));
  if (kind == ${KIND.wood}) colour *= .86 + .14 * sin(v_at.y * 160. + sin(v_at.x * 9.));
  if (kind == ${KIND.ball}) {
    float seam = min(min(abs(colour.x), abs(colour.y)), abs(abs(colour.z) - .64));
    float soft = max(fwidth(seam), .012);
    colour = mix(vec3(.012), vec3(.55, .12, .025), smoothstep(.032 - soft, .032 + soft, seam));
  }
  vec3 lit = shade(colour, v_at, normalize(v_normal), v_look.y, 1., 0.);
  if (kind >= ${KIND.button}) lit += colour * u_buttons[kind - ${KIND.button}] * 2.5;
  o_colour = vec4(finish(lit), 1.);
}`;

export function createLamplight(canvas: HTMLCanvasElement): Lamplight | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "low-power" });
  if (!gl) return null;

  const small = canvas.clientWidth < 760;
  const targets = small ? 2 : 4, samples = targets * 4;
  const casting = build(gl, castVertex(samples), castFragment(targets));
  const adding = build(gl, cornerVertex, blurFragment(targets));
  const blurring = build(gl, cornerVertex, blurFragment(1));
  const wall = build(gl, cornerVertex, wallFragment);
  const thing = build(gl, thingVertex, thingFragment);

  const mesh = buildThings();
  const things = gl.createVertexArray(), vertices = gl.createBuffer(), indices = gl.createBuffer();
  gl.bindVertexArray(things);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  [[3, 0], [3, 3], [3, 6], [4, 9], [1, 13]].forEach(([size, start], i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, start * 4);
  });
  const page = gl.createVertexArray(), corners = gl.createBuffer();
  gl.bindVertexArray(page);
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const copies = Array.from({ length: targets }, () => gl.createTexture());
  const soft = [gl.createTexture(), gl.createTexture()];
  const copyFrame = gl.createFramebuffer(), softFrames = soft.map(() => gl.createFramebuffer());

  const screen = surface(gl as unknown as WebGLRenderingContext, canvas, small);
  let on = stage(screen.width, false, small);
  let line = screen.height, width = 0, height = 0;

  const attach = (frame: WebGLFramebuffer | null, list: (WebGLTexture | null)[]) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    list.forEach((texture, i) => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [name, value] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ]) gl.texParameteri(gl.TEXTURE_2D, name, value);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0);
    });
    gl.drawBuffers(list.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  };

  const resize = (at: number, rtl: boolean, narrow: boolean) => {
    screen.resize();
    line = at;
    on = stage(screen.width, rtl, narrow);
    const w = Math.round(small ? Math.min(900, screen.width * 1.25) : Math.min(1200, screen.width));
    const h = Math.round((w * (ABOVE + BELOW)) / (on.half * 2));
    if (w !== width || h !== height) {
      width = w;
      height = h;
      attach(copyFrame, copies);
      soft.forEach((texture, i) => attach(softFrames[i], [texture]));
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    return on;
  };

  const place = (p: ReturnType<typeof build>, now: ReturnType<typeof pose>) => {
    gl.uniformMatrix4fv(p.u("u_parts"), false, now.parts);
    gl.uniform1fv(p.u("u_strings"), now.strings);
    gl.uniform1f(p.u("u_net"), now.net);
  };
  const read = (p: ReturnType<typeof build>, name: string, texture: WebGLTexture | null, slot: number) => {
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(p.u(name), slot);
  };

  const draw = (lamp: Vec2, ages: ArrayLike<number>) => {
    const now = pose(on, lamp, ages);
    // From the wall's units to -1..1 in the shadow texture, and on the screen.
    const map = [1 / on.half, 2 / (ABOVE + BELOW), 0, (BELOW - ABOVE) / (ABOVE + BELOW)] as const;
    const unit = on.unit, tall = screen.height;

    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, copyFrame);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.useProgram(casting.program);
    place(casting, now);
    gl.uniform2f(casting.u("u_lamp"), lamp[0], lamp[1]);
    gl.uniform4f(casting.u("u_map"), ...map);
    gl.uniform2f(casting.u("u_texel"), 1 / width, 1 / height);
    gl.bindVertexArray(things);
    gl.drawElementsInstanced(gl.TRIANGLES, mesh.casting, gl.UNSIGNED_INT, 0, samples);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);

    gl.bindVertexArray(page);
    gl.bindFramebuffer(gl.FRAMEBUFFER, softFrames[0]);
    gl.useProgram(adding.program);
    copies.forEach((texture, i) => read(adding, `u_from_${i}`, texture, i));
    gl.uniform2f(adding.u("u_step"), 1 / width, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, softFrames[1]);
    gl.useProgram(blurring.program);
    read(blurring, "u_from_0", soft[0], 0);
    gl.uniform2f(blurring.u("u_step"), 0, 1 / height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(wall.program);
    read(wall, "u_shadow", soft[1], 0);
    gl.uniform2f(wall.u("u_lamp"), lamp[0], lamp[1]);
    gl.uniform4f(wall.u("u_map"), ...map);
    gl.uniform4f(wall.u("u_frame"), tall / unit / canvas.height, on.half, (tall - line) / unit, on.size);
    gl.uniform4fv(wall.u("u_spots"), on.spots.flatMap(({ x, z }) => [x, z, z > 0 ? 1 : 0, 0]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(thing.program);
    place(thing, now);
    gl.uniform2f(thing.u("u_lamp"), lamp[0], lamp[1]);
    gl.uniform4f(thing.u("u_view"), 1 / on.half, (2 * unit) / tall, 0, 1 - (2 * line) / tall);
    gl.uniform1f(thing.u("u_typed"), now.typed);
    gl.uniform1f(thing.u("u_drawn"), now.drawn);
    gl.uniform4fv(thing.u("u_buttons"), now.buttons);
    gl.bindVertexArray(things);
    gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
  };

  return {
    resize,
    draw,
    watch: screen.watch,
    dispose: () => {
      for (const p of [casting, adding, blurring, wall, thing]) gl.deleteProgram(p.program);
      for (const b of [vertices, indices, corners]) gl.deleteBuffer(b);
      for (const v of [things, page]) gl.deleteVertexArray(v);
      for (const t of [...copies, ...soft]) gl.deleteTexture(t);
      for (const frame of [copyFrame, ...softFrames]) gl.deleteFramebuffer(frame);
    },
  };
}
