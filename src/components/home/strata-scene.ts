// The rock behind the journey section in raw WebGL: one full-screen shader that
// finds the layer a point is in, gives that layer its own grain, streaks or
// pebbles, and lights it all with a lamp close to the wall. Grass grows on the
// surface and two ammonites lie in the rock. Everything is measured in CSS pixels
// from the top of the canvas, with y pointing down like the page.

import { build, random, surface } from "@/components/reel-gl";
import { BEDS, BRIGHTEST, FOSSILS, type Light, type Rock } from "./strata-shape";

const TILE = 128; // the side of the two textures, in texels

const vertex = `
attribute vec2 a_corner;
void main() { gl_Position = vec4(a_corner, 0., 1.); }`;

const fragment = `
precision highp float;
uniform sampler2D u_rough;   // slope, height, fine grain
uniform sampler2D u_stones;  // slope, height, the gaps between them
uniform vec4 u_view;         // canvas height in its own pixels, those per CSS pixel, width, time
uniform float u_count;
uniform float u_tops[${BEDS}];
uniform vec4 u_beds[${BEDS}];
uniform vec4 u_fossils[${FOSSILS}];
uniform vec2 u_lamp;
const float TAU = 6.2831853;

float hash(float n) {
  n = fract(n * .1031);
  n *= n + 33.33;
  n *= n + n;
  return fract(n);
}
float wave(float x) {
  float i = floor(x), f = x - i;
  return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f)) - .5;
}
// All layers bend together: hardly behind the text, more towards the sides.
float fold(float x) {
  float side = abs(x / u_view.z - .5) * 2.;
  float lift = mix(5., 30., side * side * side) * min(1., u_view.z / 1300.);
  return lift * (sin(x * .0041 + 1.) * .65 + sin(x * .0103 + 4.) * .35);
}
// The broken edge of one layer.
float edge(float i, float x) {
  return 9. * wave(x * .021 + i * 31.) + 4. * wave(x * .09 + i * 57.) + 1.6 * wave(x * .35 + i * 11.);
}
// Height of an ammonite with a radius of about 1: a spiral tube with ribs.
float shell(vec2 q) {
  q *= 1.4;
  float r = length(q);
  if (r < .05 || r > 1.4) return 0.;
  float a = atan(q.y, q.x) / TAU;
  float turn = log(r) / log(1.9) - a, whorl = floor(turn);
  if (whorl > -.5) return 0.;
  float w = turn - whorl;
  return sqrt(max(w * (1. - w), 0.)) * 2. * (.72 + .28 * cos(TAU * 22. * a + w * 3.)) * smoothstep(.05, .2, r);
}
// Blades on the surface at a height above it, in tufts. x is how much one covers
// the point and y how far up the blade that is.
vec2 grass(float x, float rise, float seed) {
  vec2 best = vec2(0.);
  float cell = floor(x / 7.);
  for (int k = -2; k <= 2; k++) {
    float c = cell + float(k), r = hash(c + seed), lean = hash(c * 1.7 + seed + 9.) - .5;
    float tall = 4. + 25. * r * r * smoothstep(-.15, .3, wave(c * .08 + seed));
    float t = rise / tall;
    if (t > 1.) continue;
    float root = (c + .5 + lean) * 7.;
    float sway = lean * .5 + .15 * sin(u_view.w * 1.1 + root * .02) + .06 * sin(u_view.w * 2.7 + root * .11);
    t = max(t, 0.);
    float cover = 1. - smoothstep(0., .9, abs(x - root - sway * tall * t * t) - 1.1 * (1. - t));
    if (cover > best.x) best = vec2(cover, t);
  }
  return best;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, u_view.x - gl_FragCoord.y) / u_view.y;
  float y = p.y - fold(p.x);

  // The layer here, how far its edges are, and the same without their roughness.
  float id = -1., from = 0., to = 1e5, down = 1e3, up = 1e3;
  vec4 bed = vec4(0.);
  for (int i = 0; i < ${BEDS}; i++) {
    float n = float(i);
    if (n >= u_count) break;
    float gap = y - u_tops[i];
    if (abs(gap) < 24.) gap -= edge(n, p.x);
    if (gap > 0.) {
      id = n;
      from = u_tops[i];
      down = gap;
      bed = u_beds[i];
    } else if (u_tops[i] < to) {
      to = u_tops[i];
      up = -gap;
    }
  }

  vec2 away = u_lamp - p;
  float near = 1. / (1. + dot(away, away) / 62000.);
  vec3 col = vec3(0.);
  float solid = 0.;

  if (id > -.5) {
    float open = bed.a;
    // The grain belongs to its layer and moves with it.
    vec2 q = vec2(p.x + id * 173., y - from + id * 61.);
    vec4 fine = texture2D(u_rough, q / 210.);
    vec4 broad = texture2D(u_rough, q / 760. + .3);
    vec4 streak = texture2D(u_rough, vec2(q.x / 1900., q.y / 120.));
    vec4 stones = texture2D(u_stones, q / 330.);
    float kind = mod(id, 3.);
    float pebbly = kind > .5 && kind < 1.5 ? 1. : .16;
    float streaky = kind > 1.5 ? 1. : .45;

    vec2 slope = (fine.rg - .5) * .9 + (broad.rg - .5) * .8
               + (streak.rg - .5) * vec2(.1, 1.6) * streaky + (stones.rg - .5) * 1.5 * pebbly;
    float tone = .92 + .5 * (broad.b - .5) + .4 * (streak.b - .5) * streaky
               + .22 * (fine.a - .5) + .22 * (stones.b - .5) * pebbly - .3 * stones.a * pebbly;
    // An open layer is cut smooth, for the text on it.
    slope *= mix(1., .3, open);
    tone = mix(tone, mix(.92, tone, .4) * .86, open);
    slope.y += 1.4 * exp(-down / 2.5) - 1.2 * exp(-up / 2.5);

    for (int i = 0; i < ${FOSSILS}; i++) {
      vec4 f = u_fossils[i];
      vec2 s = p - f.xy;
      if (f.z < 1. || dot(s, s) > f.z * f.z * 1.1) continue;
      s /= f.z;
      vec2 turn = vec2(cos(f.w), sin(f.w));
      s = vec2(s.x * turn.x - s.y * turn.y, s.x * turn.y + s.y * turn.x);
      float h = shell(s);
      vec2 g = vec2(shell(s + vec2(.02, 0.)) - h, shell(s + vec2(0., .02)) - h) / .02;
      slope = slope * .6 + vec2(g.x * turn.x + g.y * turn.y, g.y * turn.x - g.x * turn.y) * .2;
      tone += .22 * h;
    }

    vec3 n = normalize(vec3(-slope, 1.4));
    float sky = .72 + .28 * dot(n, vec3(-.287, -.766, .575));
    float lamp = max(dot(n, normalize(vec3(away, 120.))), 0.) * near;
    col = bed.rgb * tone * (sky * .94 + vec3(1.2, 1., .72) * lamp * .44);
    col *= .35 + .65 * smoothstep(0., 3.5, down);
    col *= (.8 + .2 * smoothstep(0., 13., down)) * (.7 + .3 * smoothstep(0., 3., up));

    float light = dot(pow(max(col, 0.), vec3(2.2)), vec3(.2126, .7152, .0722));
    col *= pow(min(1., ${BRIGHTEST.toFixed(3)} / max(light, .001)), 1. / 2.2);

    // Mica: single grains that catch the lamp now and then.
    vec2 cell = floor(q / 4.);
    float pick = hash(cell.x + cell.y * 157.);
    float glint = pow(.5 + .5 * sin(u_view.w * .8 + pick * 6000.), 6.);
    col += vec3(.5, .46, .32) * step(.994, pick) * glint * near * (1. - open);
    solid = id > .5 ? 1. : clamp(down * u_view.y, 0., 1.);
  }

  float rise = u_tops[0] + edge(0., p.x) - y;
  if (rise > -4. && rise < 32.) {
    vec2 back = grass(p.x + 3., rise, 40.), front = grass(p.x, rise, 7.);
    vec3 lit = vec3(1.) + vec3(1.1, .9, .4) * near;
    vec3 leaf = mix(vec3(.13, .16, .06), vec3(.33, .40, .15), back.y) * lit;
    col = mix(col, leaf, back.x);
    solid = max(solid, back.x);
    leaf = mix(vec3(.16, .20, .07), vec3(.46, .55, .20), front.y) * lit;
    col = mix(col, leaf, front.x);
    solid = max(solid, front.x);
  }
  // A little grain keeps the dark gradients from banding.
  float grain = hash(gl_FragCoord.x + gl_FragCoord.y * 311.) - .5;
  gl_FragColor = vec4(clamp(col + grain / 200., 0., 1.) * solid, solid);
}`;

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Packs a height map that repeats: its slope in red and green, itself, and one more value. */
function pack(height: Float32Array, extra: Float32Array, steep: number) {
  const data = new Uint8ClampedArray(TILE * TILE * 4); // rounds and clamps
  const last = TILE - 1;
  for (let y = 0, i = 0; y < TILE; y++) {
    const row = y * TILE, above = ((y + last) & last) * TILE, below = ((y + 1) & last) * TILE;
    for (let x = 0; x < TILE; x++, i++) {
      data[i * 4] = 127.5 + (height[row + ((x + 1) & last)] - height[row + ((x + last) & last)]) * steep * 255;
      data[i * 4 + 1] = 127.5 + (height[below + x] - height[above + x]) * steep * 255;
      data[i * 4 + 2] = height[i] * 255;
      data[i * 4 + 3] = extra[i] * 255;
    }
  }
  return new Uint8Array(data.buffer);
}

/** Rough stone: noise in five sizes, each repeating with the tile. */
export function roughStone() {
  const roll = random(11);
  const height = new Float32Array(TILE * TILE), grain = new Float32Array(TILE * TILE);
  let share = 0.5;
  for (const cells of [4, 8, 16, 32, 64]) {
    const values = new Float32Array(cells * cells);
    for (let i = 0; i < values.length; i++) values[i] = roll();
    const step = cells / TILE;
    for (let y = 0, i = 0; y < TILE; y++) {
      const row = Math.floor(y * step), down = smooth(y * step - row);
      const top = row * cells, low = ((row + 1) % cells) * cells;
      for (let x = 0; x < TILE; x++, i++) {
        const col = Math.floor(x * step), next = (col + 1) % cells, along = smooth(x * step - col);
        const a = values[top + col] + (values[top + next] - values[top + col]) * along;
        const b = values[low + col] + (values[low + next] - values[low + col]) * along;
        height[i] += share * (a + (b - a) * down);
      }
    }
    share /= 2;
  }
  for (let i = 0; i < grain.length; i++) grain[i] = roll();
  return pack(height, grain, 2);
}

/** Pebbles set in stone: cells around scattered points, and the gaps between them. */
export function pebbles() {
  const roll = random(23), cells = 9;
  // Across, down and size of one point per cell.
  const points = new Float32Array(cells * cells * 3);
  for (let i = 0; i < points.length; i++) points[i] = roll();
  const height = new Float32Array(TILE * TILE), gaps = new Float32Array(TILE * TILE);
  for (let y = 0, i = 0; y < TILE; y++) {
    const v = (y / TILE) * cells, row = Math.floor(v);
    for (let x = 0; x < TILE; x++, i++) {
      const u = (x / TILE) * cells, col = Math.floor(u);
      let first = 9, second = 9, size = 0;
      for (let r = row - 1; r <= row + 1; r++) {
        const line = ((r + cells) % cells) * cells;
        for (let c = col - 1; c <= col + 1; c++) {
          const at = (line + ((c + cells) % cells)) * 3;
          const dx = c + points[at] - u, dy = r + points[at + 1] - v;
          const far = dx * dx + dy * dy;
          if (far < first) {
            second = first;
            first = far;
            size = points[at + 2];
          } else if (far < second) second = far;
        }
      }
      const inside = Math.sqrt(second) - Math.sqrt(first);
      height[i] = smooth(Math.min(1, inside / 0.35)) * (0.45 + 0.55 * size);
      gaps[i] = 1 - Math.min(1, inside / 0.12);
    }
  }
  return pack(height, gaps, 1.1);
}

export function createStrata(canvas: HTMLCanvasElement) {
  // What was drawn stays, so only the part near the screen is drawn again.
  const gl = canvas.getContext("webgl", { antialias: false, depth: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const rock = build(gl, vertex, fragment);
  const screen = surface(gl, canvas, false, 1.5, 4096);

  const cover = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cover);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = rock.at("a_corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const textures = [roughStone(), pebbles()].map((data, unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, TILE, TILE, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return texture;
  });
  gl.useProgram(rock.program);
  gl.uniform1i(rock.u("u_rough"), 0);
  gl.uniform1i(rock.u("u_stones"), 1);
  gl.enable(gl.SCISSOR_TEST);

  let drawn = ""; // the size of what is on the canvas

  /** Draws from CSS pixel `from` to `to` down the canvas, or all of it after a change of size. */
  const draw = ({ count, tops, beds, fossils }: Rock, { time, lamp }: Light, from: number, to: number, moving: boolean) => {
    if (moving) screen.watch();
    const { width, height } = canvas;
    const scale = height / screen.height;
    const size = `${width} ${height}`;
    if (size !== drawn) [from, to, drawn] = [0, screen.height, size];
    const low = Math.max(0, Math.floor(height - to * scale)), high = Math.min(height, Math.ceil(height - from * scale));
    if (high <= low) return;
    gl.scissor(0, low, width, high - low);
    gl.uniform4f(rock.u("u_view"), height, scale, screen.width, time);
    gl.uniform1f(rock.u("u_count"), count);
    gl.uniform1fv(rock.u("u_tops"), tops);
    gl.uniform4fv(rock.u("u_beds"), beds);
    gl.uniform4fv(rock.u("u_fossils"), fossils);
    gl.uniform2f(rock.u("u_lamp"), lamp[0], lamp[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    resize: screen.resize,
    draw,
    dispose: () => {
      gl.deleteBuffer(cover);
      textures.forEach((texture) => gl.deleteTexture(texture));
      gl.deleteProgram(rock.program);
    },
  };
}
