// Oussama turns into the reel: his picture in the hero comes apart into small pieces,
// which fly to the middle of the screen and build the reel's picture. His face leaves
// last and lands on his face there. Raw WebGL; everything follows from `p`, 0 in the
// hero and 1 in the reel, so closing the reel is the same film backwards.

import { TAU, build, random } from "@/components/reel-gl";

export type Box = { x: number; y: number; w: number; h: number };
/** Three stops along an axis, in page pixels, and how dark the hero's shade is at each. */
export type Ramp = { at: [number, number, number]; dark: [number, number, number] };
export type View = {
  person: Box; // the whole photo's place on the page, mirrored when `flip`
  reel: Box;
  radius: number;
  across: Ramp;
  down: Ramp;
  /** Where the photo starts to dissolve into the page below it, and where it is gone. */
  fade: [number, number];
};
export type Morph = {
  /** Shows this picture as the reel's, for the way back. */
  picture: (source: HTMLVideoElement) => void;
  draw: (p: number, view: View) => void;
  dispose: () => void;
};

const PHOTO = { w: 1672, h: 941 };
// The same face in both pictures: its centre, and how many photo pixels make one of the reel's 1080.
const FACE = { x: 1250, y: 313 };
const REEL_FACE = { x: 232, y: 606 };
const FACE_SCALE = 0.79;
const PIECE = 8; // photo pixels

// When a place in the photo lets go: the edges first, the face last.
const leaves = `
float leaves(vec2 uv) {
  vec2 far = (uv * vec2(${PHOTO.w}., ${PHOTO.h}.) - vec2(${FACE.x}., ${FACE.y}.)) / vec2(620., 640.);
  vec2 cell = floor(uv * vec2(${PHOTO.w / PIECE}., ${Math.round(PHOTO.h / PIECE)}.));
  float grain = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  return .02 + .3 * (1. - clamp(length(far), 0., 1.)) + .08 * grain;
}`;

// The hero's shade and the way its photo ends, so that nothing jumps when this
// canvas takes over from the page.
const hero = `
uniform vec3 u_ax, u_ad, u_dx, u_dd;
uniform vec2 u_fade;
float ramp(float x, vec3 at, vec3 v) {
  return x < at.y ? mix(v.x, v.y, clamp((x - at.x) / (at.y - at.x), 0., 1.))
                  : mix(v.y, v.z, clamp((x - at.y) / (at.z - at.y), 0., 1.));
}
vec4 inHero(vec4 c, vec2 px, float much) {
  float light = (1. - ramp(px.x, u_ax, u_ad)) * (1. - ramp(px.y, u_dx, u_dd));
  c.rgb = mix(c.rgb, mix(vec3(.086, .065, .053) * c.a, c.rgb, light), much);
  return c * mix(1., 1. - smoothstep(u_fade.x, u_fade.y, px.y), much);
}`;

const wholeVertex = `
attribute vec2 a_at;
uniform vec4 u_person;
uniform vec2 u_size;
uniform float u_flip;
varying vec2 v_uv, v_px;
void main() {
  v_uv = a_at;
  v_px = u_person.xy + vec2(mix(a_at.x, 1. - a_at.x, u_flip), a_at.y) * u_person.zw;
  gl_Position = vec4((v_px / u_size * 2. - 1.) * vec2(1., -1.), 0., 1.);
}`;
const wholeFragment = `
precision highp float;
uniform sampler2D u_photo;
uniform float u_p;
varying vec2 v_uv, v_px;
${leaves}
${hero}
void main() {
  if (u_p > leaves(v_uv)) discard;
  gl_FragColor = inHero(texture2D(u_photo, v_uv), v_px, 1. - smoothstep(0., .3, u_p));
}`;

const pieceVertex = `
precision highp float;
attribute vec2 a_from, a_to;
attribute vec3 a_luck;
uniform vec4 u_person, u_reel;
uniform vec2 u_size;
uniform float u_flip, u_dpr, u_p, u_cell;
varying vec2 v_from, v_to, v_px, v_span;
varying float v_k;
${leaves}
void main() {
  float go = leaves(a_from);
  float k = clamp((u_p - go) / (.5 + .1 * a_luck.x), 0., 1.);
  float e = k * k * k * (k * (k * 6. - 15.) + 10.);
  float air = sin(k * ${(TAU / 2).toFixed(5)});
  vec2 from = u_person.xy + vec2(mix(a_from.x, 1. - a_from.x, u_flip), a_from.y) * u_person.zw;
  vec2 to = u_reel.xy + a_to * u_reel.zw;
  vec2 way = to - from;
  // one slow gust for all of them, and a path of its own for each
  vec2 gust = vec2(sin(from.y * .009 + u_p * 5.), cos(from.x * .007 - u_p * 4.)) * .07 * u_reel.w;
  vec2 own = vec2(-way.y, way.x) * (a_luck.y - .5) * .5;
  v_px = mix(from, to, e) + air * (gust + own - vec2(0., .05 * u_reel.w));
  float start = ${PIECE}. / ${PHOTO.w}. * u_person.z;
  float near = mix(1., .45 + 1.1 * a_luck.z * a_luck.z, air);
  float size = mix(start, u_cell, e) * near + .8;
  v_k = k;
  v_from = a_from;
  v_to = a_to;
  v_span = vec2(size / u_person.z, size / u_reel.z);
  gl_PointSize = u_p > go ? size * u_dpr : 0.;
  gl_Position = u_p > go ? vec4((v_px / u_size * 2. - 1.) * vec2(1., -1.), 0., 1.) : vec4(2., 2., 0., 1.);
}`;
const pieceFragment = `
precision highp float;
uniform sampler2D u_photo, u_picture;
uniform vec4 u_person, u_reel;
uniform float u_flip, u_radius;
varying vec2 v_from, v_to, v_px, v_span;
varying float v_k;
${hero}
void main() {
  vec2 at = gl_PointCoord - .5;
  float air = sin(v_k * ${(TAU / 2).toFixed(5)});
  // squares where they fit together, dots in the air
  float round = smoothstep(.1, .5, air);
  float shape = mix(1., 1. - smoothstep(.42, .5, length(at)), round);
  vec2 uv = v_from + at * v_span.x * vec2(1. - 2. * u_flip, u_person.z / u_person.w);
  vec4 was = texture2D(u_photo, uv);
  was = inHero(was, v_px, 1. - smoothstep(0., .3, v_k));
  vec2 to = v_to + at * v_span.y * vec2(1., u_reel.z / u_reel.w);
  vec4 is = vec4(texture2D(u_picture, to).rgb, 1.);
  vec2 corner = max(abs(to - .5) * u_reel.zw - .5 * u_reel.zw + u_radius, 0.);
  is *= mix(1., 1. - smoothstep(-.5, .5, length(corner) - u_radius), smoothstep(.85, 1., v_k));
  vec4 c = mix(was, is, smoothstep(.12, .6, v_k));
  c.rgb += air * .1 * c.a;
  gl_FragColor = c * shape;
}`;

/** The places in the photo where he is, in photo pixels, from top to bottom. */
function silhouette(photo: HTMLImageElement) {
  const w = Math.floor(PHOTO.w / PIECE), h = Math.floor(PHOTO.h / PIECE);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No 2D canvas");
  ctx.drawImage(photo, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && data[4 * (y * w + x) + 3] > 190;
  const rows: number[][] = [];
  for (let y = 0; y < h; y++) {
    const row = Array.from({ length: w }, (_, x) => x).filter((x) => solid(x, y));
    if (row.length) rows.push(row.flatMap((x) => [x, y]));
  }
  if (!rows.length) throw new Error("The photo is empty");
  return { w, h, solid, rows };
}

/** Throws without WebGL; the reel then opens with a plain fade. */
export function createMorph(
  canvas: HTMLCanvasElement,
  photo: HTMLImageElement,
  poster: HTMLImageElement,
  reelWidth: number,
  flip: boolean,
): Morph {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) throw new Error("No WebGL");
  const whole = build(gl, wholeVertex, wholeFragment);
  const piece = build(gl, pieceVertex, pieceFragment);

  // One piece per small square of the reel. Where his portrait there covers him here,
  // a piece goes from the one to the same place on the other; the sky and the court
  // are made from the rest of him, the top from his hair and the bottom from his sleeves.
  const cols = Math.round(Math.min(120, Math.max(64, reelWidth / 5.5)));
  const rows = Math.round((cols * 16) / 9);
  const him = silhouette(photo);
  const luck = random(7);
  const data = new Float32Array(cols * rows * 7);
  for (let i = 0; i < cols * rows; i++) {
    const u = ((i % cols) + 0.5) / cols, v = (Math.floor(i / cols) + 0.5) / rows;
    const dx = (u * 1080 - REEL_FACE.x) * FACE_SCALE;
    let x = Math.floor((FACE.x + (flip ? -dx : dx)) / PIECE);
    let y = Math.floor((FACE.y + (v * 1920 - REEL_FACE.y) * FACE_SCALE) / PIECE);
    if (!him.solid(x, y)) {
      const at = Math.max(0, Math.min(0.999, v + (luck() - 0.5) * 0.25));
      const row = him.rows[Math.floor(at * him.rows.length)];
      const pick = 2 * Math.floor((luck() * row.length) / 2);
      [x, y] = [row[pick], row[pick + 1]];
    }
    data.set([((x + 0.5) * PIECE) / PHOTO.w, ((y + 0.5) * PIECE) / PHOTO.h, u, v, luck(), luck(), luck()], i * 7);
  }

  const pieces = gl.createBuffer(), corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pieces);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);

  const load = (unit: number, source: TexImageSource) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  };
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  [photo, poster].forEach((source, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    load(unit, source);
  });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const use = ({ program, u }: typeof whole, p: number, { person, reel, radius, across, down, fade }: View, w: number, h: number) => {
    gl.useProgram(program);
    gl.uniform1i(u("u_photo"), 0);
    gl.uniform1i(u("u_picture"), 1);
    gl.uniform4f(u("u_person"), person.x, person.y, person.w, person.h);
    gl.uniform4f(u("u_reel"), reel.x, reel.y, reel.w, reel.h);
    gl.uniform2f(u("u_size"), w, h);
    gl.uniform1f(u("u_flip"), flip ? 1 : 0);
    gl.uniform1f(u("u_p"), p);
    gl.uniform1f(u("u_radius"), radius);
    gl.uniform1f(u("u_cell"), reel.w / cols);
    gl.uniform1f(u("u_dpr"), canvas.width / w);
    gl.uniform3fv(u("u_ax"), across.at);
    gl.uniform3fv(u("u_ad"), across.dark);
    gl.uniform3fv(u("u_dx"), down.at);
    gl.uniform3fv(u("u_dd"), down.dark);
    gl.uniform2fv(u("u_fade"), fade);
  };
  const feed = (at: number, size: number, stride: number, offset: number) => {
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
  };
  const clear = (at: number[]) => at.forEach((i) => gl.disableVertexAttribArray(i));

  return {
    picture: (source) => load(1, source),
    draw(p, view) {
      const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (p < 0.45) {
        use(whole, p, view, w, h);
        gl.bindBuffer(gl.ARRAY_BUFFER, corners);
        const at = whole.at("a_at");
        feed(at, 2, 2, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        clear([at]);
      }
      use(piece, p, view, w, h);
      gl.bindBuffer(gl.ARRAY_BUFFER, pieces);
      const at = [piece.at("a_from"), piece.at("a_to"), piece.at("a_luck")];
      feed(at[0], 2, 7, 0);
      feed(at[1], 2, 7, 2);
      feed(at[2], 3, 7, 4);
      gl.drawArrays(gl.POINTS, 0, cols * rows);
      clear(at);
    },
    dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
