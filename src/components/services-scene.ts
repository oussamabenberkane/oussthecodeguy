/** Raw WebGL renderer for the services stage. No library: two small programs and a backdrop. */
import { anchors, shapes, signal, type Shape, type Vec3 } from "./services-shapes";

export type Frame = {
  from: number;
  to: number;
  /** 0 = `from` at rest, 1 = `to` at rest. */
  mix: number;
  time: number;
  yaw: number;
  pitch: number;
  /** Clip-space pointer position and how strongly it is felt. */
  pointer: [number, number, number];
  rtl: boolean;
};
export type Label = { x: number; y: number; opacity: number };
export type Scene = {
  resize: () => void;
  /** Builds one shape ahead of time. Returns false when all are ready. */
  prepare: () => boolean;
  draw: (frame: Frame) => Label[];
  dispose: () => void;
};

const FOCAL = 3.3;
const TRAIL = 110;

/** One framing per shape. sway = how far the shot drifts around it. */
const shots = [
  { yaw: 0.12, pitch: 0.5, dist: 6.2, sway: 0.5, lift: 0 },
  { yaw: -0.62, pitch: 0.5, dist: 7.3, sway: 0.16, lift: 0.04 },
  { yaw: 0.42, pitch: 0.2, dist: 7, sway: 0.3, lift: 0 },
  { yaw: 0.5, pitch: 0.42, dist: 7.5, sway: 0.2, lift: 0.02 },
  { yaw: 0, pitch: 0.1, dist: 6.6, sway: 0.22, lift: 0 },
];

const camera = `
uniform vec4 u_turn;
uniform vec4 u_lens;
uniform vec4 u_view;
vec4 project(vec3 p) {
  p.xz = vec2(p.x * u_turn.x + p.z * u_turn.y, p.z * u_turn.x - p.x * u_turn.y);
  p.yz = vec2(p.y * u_turn.z - p.z * u_turn.w, p.y * u_turn.w + p.z * u_turn.z);
  p.xy = vec2(p.x * u_view.x - p.y * u_view.y, p.x * u_view.y + p.y * u_view.x);
  float d = u_lens.x - p.z;
  return vec4(vec2(p.x / u_lens.y, p.y) * ${FOCAL.toFixed(2)} + u_view.zw * d, 0., d);
}`;

const pointsVertex = `
attribute vec4 a_start, a_end, b_start, b_end, a_seed;
uniform float u_mix, u_time, u_scale, u_aperture;
uniform vec3 u_pointer;
varying vec4 v_color;
varying float v_blur;
${camera}
vec4 travel(vec4 a, vec4 b) {
  vec3 span = b.xyz - a.xyz;
  if (dot(span, span) < 1e-7) return vec4(a.xyz, 1.);
  float loop = step(a.w, -.5);
  float f = fract(a_seed.w + u_time * mix(.24 + .08 * a_seed.x, .9, loop));
  f = mix(f, fract(u_time * .9), loop);
  vec3 p = a.xyz + span * f;
  if (a.w > 0.) p = normalize(p) * (length(a.xyz) + a.w * sin(3.14159 * f));
  return vec4(p, mix(smoothstep(0., .12, f) * smoothstep(1., .88, f), 1., loop));
}
void main() {
  vec4 a = travel(a_start, a_end), b = travel(b_start, b_end);
  // The change sweeps across the shape instead of happening everywhere at once.
  float delay = .3 * a_seed.x + .35 * clamp(a.x * .22 + .5, 0., 1.);
  float m = smoothstep(0., 1., clamp(u_mix * 1.65 - delay, 0., 1.));
  float loose = 4. * m * (1. - m);
  vec3 p = mix(a.xyz, b.xyz, m);
  p += loose * (.5 * sin(a.yzx * 1.9 + a_seed.xyz * 2.4 + u_time * .7) + .25 * (a_seed.xyz - .5));
  float tone = mix(a_end.w, b_end.w, m);
  float light = min(tone, 1.) * (1. - .45 * clamp(tone - 1., 0., 1.)) * mix(a.w, b.w, m) * (.86 + .14 * sin(u_time * 1.3 + a_seed.w * 40.));

  vec4 clip = project(p);
  vec2 away = (clip.xy / clip.w - u_pointer.xy) * vec2(u_lens.y, 1.);
  float push = u_pointer.z * exp(-dot(away, away) * 18.);
  clip.xy += normalize(away + 1e-5) * vec2(1. / u_lens.y, 1.) * push * .1 * clip.w;

  float lime = clamp(tone - 1., 0., 1.);
  float size = .019 + .008 * min(tone, 1.) + .02 * lime;
  float blur = u_aperture * abs(clip.w - u_lens.x) / u_lens.x;
  gl_Position = clip;
  gl_PointSize = min(u_scale * (size + blur) / clip.w, 90. * u_lens.w);
  v_blur = clamp(blur / size, 0., 1.);
  float fade = pow(size / (size + blur), 1.7) * smoothstep(.5, 1.6, clip.w);
  vec3 color = mix(vec3(.56, .77, .9), vec3(.66, .95, .16), max(lime, push * .8));
  v_color = vec4(color * light * fade * (1. + push * 1.2), 1.);
}`;

const pointsFragment = `
precision mediump float;
varying vec4 v_color;
varying float v_blur;
void main() {
  float r = length(gl_PointCoord * 2. - 1.);
  float sharp = exp(-r * r * 4.5) * smoothstep(1., .8, r);
  float bokeh = smoothstep(1., .82, r) * (.35 + .3 * r);
  gl_FragColor = vec4(v_color.rgb * mix(sharp, bokeh, v_blur), 1.);
}`;

const trailVertex = `
attribute vec4 a_point;
uniform float u_scale;
varying vec4 v_color;
varying float v_blur;
${camera}
void main() {
  gl_Position = project(a_point.xyz);
  float head = step(a_point.w, .001), left = 1. - a_point.w;
  gl_PointSize = u_scale * mix(.018 + .05 * left, .42, head) / gl_Position.w;
  v_blur = 0.;
  v_color = vec4(mix(vec3(.5, .8, .1) * left * left * .28, vec3(.8, 1., .3), head), 1.);
}`;

const backVertex = `
attribute vec2 a_corner;
varying vec2 v_uv;
void main() { v_uv = a_corner; gl_Position = vec4(a_corner, 0., 1.); }`;

const backFragment = `
precision highp float;
varying vec2 v_uv;
uniform vec4 u_back;
void main() {
  vec2 d = (v_uv - u_back.xy) * vec2(u_back.z, 1.);
  float glow = exp(-dot(d, d) * .75);
  vec3 color = mix(vec3(.018, .085, .14), vec3(.05, .235, .33), glow * (.8 + .5 * u_back.w));
  color *= 1. - .38 * smoothstep(.55, 1.5, length(v_uv * vec2(.85, 1.)));
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  gl_FragColor = vec4(color + (grain - .5) * .012, 1.);
}`;

function build(gl: WebGLRenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    // A lost context also fails to link; the caller falls back to text only.
    const reason = gl.getAttachedShaders(program)?.map((s) => gl.getShaderInfoLog(s)).join("\n");
    throw new Error(`Services stage shader: ${gl.getProgramInfoLog(program)} ${reason}`);
  }
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    at: (name: string) => gl.getAttribLocation(program, name),
    u: (name: string) => {
      if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(program, name));
      return uniforms.get(name)!;
    },
  };
}

const ease = (t: number) => t * t * (3 - 2 * t);
const blend = (a: number, b: number, t: number) => a + (b - a) * t;

export function createScene(canvas: HTMLCanvasElement): Scene | null {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  const small = window.matchMedia("(max-width: 900px), (pointer: coarse)").matches;
  const count = small ? 8000 : 16000;
  const points = build(gl, pointsVertex, pointsFragment);
  const trail = build(gl, trailVertex, pointsFragment);
  const back = build(gl, backVertex, backFragment);

  const upload = (data: Float32Array) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return buffer;
  };
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  const seedBuffer = upload(seeds);
  const corners = upload(new Float32Array([-1, -1, 3, -1, -1, 3]));
  const trailData = new Float32Array(TRAIL * 4);
  const trailBuffer = gl.createBuffer();

  // Shapes are built while the page is idle, or on first use if that comes sooner.
  const buffers: { start: WebGLBuffer | null; end: WebGLBuffer | null }[] = [];
  const shape = (i: number) => {
    if (!buffers[i]) {
      const built: Shape = shapes[i](count);
      buffers[i] = { start: upload(built.start), end: upload(built.end) };
    }
    return buffers[i];
  };

  const attribute = (location: number, buffer: WebGLBuffer | null, size: number) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
  };

  let width = 1, height = 1, dpr = 1;
  let limit = small ? 1.75 : 2;
  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, limit);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();

  // Give up resolution before giving up smoothness.
  let last = 0, slow = 0;
  const watch = () => {
    const now = performance.now(), gap = now - last;
    last = now;
    if (gap > 200) return;
    slow = gap > 26 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 45 && limit > 0.75) {
      limit = Math.max(0.75, Math.min(limit, dpr) * 0.75);
      slow = 0;
      resize();
    }
  };

  const draw = ({ from, to, mix, time, yaw, pitch, pointer, rtl }: Frame): Label[] => {
    watch();
    const a = shots[from], b = shots[to];
    const t = ease(mix), rush = Math.sin(Math.PI * mix);
    const aspect = width / height;
    const stacked = width < 760;
    // Portrait screens put the shape above the words; wide ones put it beside them.
    const shiftX = stacked ? 0 : (rtl ? -1 : 1) * 0.4;
    const shiftY = (stacked ? 0.36 : 0.04) + blend(a.lift, b.lift, t);
    const room = stacked ? Math.max(1.2, 1.2 / aspect) : Math.max(1, 1.75 / aspect);

    const sway = Math.sin(time * 0.22);
    const turn = blend(a.yaw + a.sway * sway, b.yaw + b.sway * sway, t) + yaw + rush * 0.55;
    const tip = blend(a.pitch, b.pitch, t) + pitch + 0.03 * Math.sin(time * 0.31);
    const roll = rush * -0.1;
    const dist = blend(a.dist, b.dist, t) * room * (1 - 0.4 * rush);
    const cy = Math.cos(turn), sy = Math.sin(turn), cx = Math.cos(tip), sx = Math.sin(tip);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const scale = (FOCAL * height * dpr) / 2 * Math.sqrt(room);

    const lens = (p: ReturnType<typeof build>) => {
      gl.useProgram(p.program);
      gl.uniform4f(p.u("u_turn"), cy, sy, cx, sx);
      gl.uniform4f(p.u("u_lens"), dist, aspect, 0, dpr);
      gl.uniform4f(p.u("u_view"), cr, sr, shiftX, shiftY);
      gl.uniform1f(p.u("u_scale"), scale);
    };

    gl.disable(gl.BLEND);
    gl.useProgram(back.program);
    attribute(back.at("a_corner"), corners, 2);
    gl.uniform4f(back.u("u_back"), shiftX, shiftY, aspect, rush);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    // Screen rather than add, so dense lime stays lime instead of clipping to white.
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    lens(points);
    gl.uniform1f(points.u("u_mix"), mix);
    gl.uniform1f(points.u("u_time"), time);
    gl.uniform1f(points.u("u_aperture"), 0.045 + rush * 0.1);
    gl.uniform3f(points.u("u_pointer"), ...pointer);
    const first = shape(from), second = shape(to);
    attribute(points.at("a_start"), first.start, 4);
    attribute(points.at("a_end"), first.end, 4);
    attribute(points.at("b_start"), second.start, 4);
    attribute(points.at("b_end"), second.end, 4);
    attribute(points.at("a_seed"), seedBuffer, 4);
    gl.drawArrays(gl.POINTS, 0, count);

    for (let i = 0; i < TRAIL; i++) {
      const then = time + 60 - i * 0.012;
      const p = signal[from](then);
      if (from !== to && t > 0) {
        const q = signal[to](then);
        for (let k = 0; k < 3; k++) p[k] = blend(p[k], q[k], t);
      }
      trailData.set(p, i * 4);
      trailData[i * 4 + 3] = i / TRAIL;
    }
    lens(trail);
    gl.bindBuffer(gl.ARRAY_BUFFER, trailBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, trailData, gl.DYNAMIC_DRAW);
    attribute(trail.at("a_point"), trailBuffer, 4);
    gl.drawArrays(gl.POINTS, 0, TRAIL);

    // Same projection as the shader, for the HTML captions.
    const settled = mix > 0.5 ? to : from;
    const opacity = from === to ? 1 : Math.max(0, Math.abs(mix - 0.5) * 6 - 2);
    return anchors[settled].map(([x, y, z]: Vec3) => {
      const x1 = x * cy + z * sy, z1 = z * cy - x * sy;
      const y1 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
      const d = dist - z2;
      const px = ((x1 * cr - y1 * sr) / aspect * FOCAL) / d + shiftX;
      const py = ((x1 * sr + y1 * cr) * FOCAL) / d + shiftY;
      // Béjaïa is hidden when it turns to the far side of the globe.
      const facing = settled === 0 ? Math.max(0, Math.min(1, z2 * 3)) : 1;
      return { x: (px + 1) / 2 * width, y: (1 - py) / 2 * height, opacity: opacity * facing };
    });
  };

  return {
    resize,
    prepare: () => {
      const next = shapes.findIndex((_, i) => !buffers[i]);
      if (next >= 0) shape(next);
      return next >= 0;
    },
    draw,
    dispose: () => {
      for (const b of buffers) if (b) { gl.deleteBuffer(b.start); gl.deleteBuffer(b.end); }
      for (const b of [seedBuffer, corners, trailBuffer]) gl.deleteBuffer(b);
      for (const p of [points, trail, back]) gl.deleteProgram(p.program);
    },
  };
}
