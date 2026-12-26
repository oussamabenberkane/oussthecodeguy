/** WebGL and point-cloud helpers shared by the two reels (services and passions), the footer's bay, the ledge and the journey's rock. */

export type Vec3 = [number, number, number];
export type Frame = {
  from: number;
  to: number;
  /** 0 = `from` at rest, 1 = `to` at rest. */
  mix: number;
  time: number;
  /** Seconds since the last frame, and whether the reel is paused or motion is reduced. */
  dt: number;
  still: boolean;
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
  /** What a tap (with its clip-space position) or the scene's button does. */
  act?: (at?: [number, number]) => void;
  /** True while something started by the visitor is still moving. */
  busy?: () => boolean;
  dispose: () => void;
};

export const TAU = Math.PI * 2;
export const FOCAL = 3.3;

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export function inside(ring: number[], lon: number, lat: number) {
  let hit = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const yi = ring[i + 1], yj = ring[j + 1];
    if (yi > lat !== yj > lat && lon < ((ring[j] - ring[i]) * (lat - yi)) / (yj - yi) + ring[i])
      hit = !hit;
  }
  return hit;
}

export const camera = `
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

export const pointsFragment = `
precision mediump float;
varying vec4 v_color;
varying float v_blur;
void main() {
  float r = length(gl_PointCoord * 2. - 1.);
  float sharp = exp(-r * r * 4.5) * smoothstep(1., .8, r);
  float bokeh = smoothstep(1., .82, r) * (.35 + .3 * r);
  vec3 light = min(v_color.rgb * mix(sharp, bokeh, v_blur), 1.);
  gl_FragColor = vec4(light, max(light.r, max(light.g, light.b)));
}`;

export function build(gl: WebGLRenderingContext, vertex: string, fragment: string) {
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
    throw new Error(`Reel shader: ${gl.getProgramInfoLog(program)} ${reason}`);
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

export const ease = (t: number) => t * t * (3 - 2 * t);
export const blend = (a: number, b: number, t: number) => a + (b - a) * t;

/** Keeps the canvas at the right size, neither side over `side` pixels, and gives up resolution before smoothness. */
export function surface(gl: WebGLRenderingContext, canvas: HTMLCanvasElement, small: boolean, limit = small ? 1.75 : 2, side = Infinity) {
  const size = { width: 1, height: 1, dpr: 1 };
  const resize = () => {
    size.width = Math.max(1, canvas.clientWidth);
    size.height = Math.max(1, canvas.clientHeight);
    size.dpr = Math.min(window.devicePixelRatio || 1, limit, side / size.width, side / size.height);
    canvas.width = Math.round(size.width * size.dpr);
    canvas.height = Math.round(size.height * size.dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  let last = 0, slow = 0;
  const watch = () => {
    const now = performance.now(), gap = now - last;
    last = now;
    if (gap > 200) return;
    slow = gap > 26 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 45 && limit > 0.75) {
      limit = Math.max(0.75, Math.min(limit, size.dpr) * 0.75);
      slow = 0;
      resize();
    }
  };
  return Object.assign(size, { resize, watch });
}
