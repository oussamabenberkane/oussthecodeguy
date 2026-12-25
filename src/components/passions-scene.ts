/** Raw WebGL renderer for "More than the stack". It also runs the small thing each scene lets you do. */
import { FOCAL, blend, build, camera, ease, pointsFragment, surface, type Frame, type Label, type Scene, type Vec3 } from "./reel-gl";
import { BALL, FLOOR, buttons, caret, mic, part, passions, photo, rim, strings, swing } from "./passions-shapes";

export const MUSIC = 1, COURT = 2, GAMING = 3, CODING = 4, BOOKS = 5;
const SCENES = passions.length + 1;

/** One framing per scene. The photo's own framing follows the picture on the page. */
const shots = [
  { yaw: 0, pitch: 0, dist: 6, sway: 0 },
  { yaw: 0.1, pitch: 0.06, dist: 8, sway: 0.2 },
  { yaw: -0.42, pitch: 0.16, dist: 7.7, sway: 0.16 },
  { yaw: -0.22, pitch: -0.42, dist: 5.9, sway: 0.24 },
  { yaw: -0.2, pitch: 0.22, dist: 7, sway: 0.13 },
  { yaw: 0.3, pitch: 0.72, dist: 6.7, sway: 0.18 },
];

const glsl = (p: Vec3) => `vec3(${p.map((v) => v.toFixed(4)).join(",")})`;
const is = (kind: number) => `kind < ${(kind + 0.5).toFixed(1)}`;

const vertex = `
attribute vec4 a_place, a_paint, b_place, b_paint, a_seed;
uniform float u_mix, u_time, u_clock, u_scale, u_aperture, u_typed, u_page, u_net, u_voice, u_shown;
uniform float u_strings[6], u_press[8];
uniform vec2 u_stick;
uniform vec3 u_pointer, u_caret;
uniform vec4 u_ball, u_ripple;
varying vec4 v_color;
varying float v_blur;
${camera}
// Moves a particle with the part it belongs to. w = how brightly it is lit.
vec4 pose(vec4 at, float extra) {
  vec3 p = at.xyz;
  float kind = at.w, light = 1.;
  if (${is(part.still)}) return vec4(p, 1.);
  if (${is(part.voice)}) {
    float f = fract(extra + u_time * .16);
    p = ${glsl(mic)} + p * (.3 + 1.05 * f);
    light = sin(3.14159 * f) * (.2 + .8 * u_voice);
  } else if (${is(part.ball)}) {
    float c = cos(u_ball.w), s = sin(u_ball.w);
    p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c);
    light = .55 + .6 * clamp((p.y + p.z * .6) / ${BALL.toFixed(2)} * .5 + .5, 0., 1.);
    p += u_ball.xyz;
  } else if (${is(part.net)}) {
    p.x += extra * extra * u_net * .2 * sin(u_clock * 13.);
    p.y += extra * u_net * .16 * sin(u_clock * 17. + 1.);
    light = 1. + u_net * .5;
  } else if (${is(part.code)}) {
    light = step(extra, u_typed + .0005) * (1. + .9 * smoothstep(.06, 0., u_typed - extra));
  } else if (${is(part.caret)}) {
    p += u_caret;
    light = step(.35, fract(u_clock * .9)) * 1.2;
  } else if (${is(part.page)}) {
    // Each strip of the page turns a little later than the one before it.
    float turn = 3.14159 * smoothstep(0., 1., clamp(u_page * 1.45 - extra * .45, 0., 1.));
    float across = p.x, high = p.y;
    p.x = cos(turn) * across;
    p.y = sin(turn) * across + high * mix(1., abs(cos(turn)), .8);
    light = 1. + .5 * sin(turn);
  } else if (kind < ${part.string.toFixed(1)}) {
    p.xy += u_stick * .05;
  } else if (kind < ${part.button.toFixed(1)}) {
    float swing = u_strings[int(kind - ${(part.string - 0.5).toFixed(1)})];
    p += ${glsl(swing)} * swing * .05 * sin(3.14159 * extra) * sin(u_clock * (34. + kind) + extra * 3.);
    light = .8 + 1.6 * abs(swing);
  } else {
    float down = u_press[int(kind - ${(part.button - 0.5).toFixed(1)})];
    p.z -= down * .07;
    light = .85 + 1.3 * down;
  }
  return vec4(p, light);
}
void main() {
  vec4 a = pose(a_place, a_paint.w), b = pose(b_place, b_paint.w);
  float delay = .3 * a_seed.x + .35 * clamp(a.x * .22 + .5, 0., 1.);
  float m = smoothstep(0., 1., clamp(u_mix * 1.65 - delay, 0., 1.));
  float loose = 4. * m * (1. - m);
  vec3 p = mix(a.xyz, b.xyz, m);
  p += loose * (.5 * sin(a.yzx * 1.9 + a_seed.xyz * 2.4 + u_time * .7) + .25 * (a_seed.xyz - .5));
  vec3 color = mix(a_paint.rgb * a.w, b_paint.rgb * b.w, m) * (.88 + .12 * sin(u_time * 1.3 + a_seed.w * 40.));
  // A tap sends one ring of light through the shape.
  float ring = distance(p, u_ripple.xyz) - u_ripple.w * 2.6;
  color *= 1. + 1.6 * exp(-ring * ring * 30.) * smoothstep(1.2, 0., u_ripple.w);

  vec4 clip = project(p);
  vec2 away = (clip.xy / clip.w - u_pointer.xy) * vec2(u_lens.y, 1.);
  float push = u_pointer.z * exp(-dot(away, away) * 26.);
  clip.xy += normalize(away + 1e-5) * vec2(1. / u_lens.y, 1.) * push * .035 * clip.w;

  float size = .026;
  float blur = u_aperture * abs(clip.w - u_lens.x) / u_lens.x;
  gl_Position = clip;
  gl_PointSize = min(u_scale * (size + blur) / clip.w, 90. * u_lens.w);
  v_blur = clamp(blur / size, 0., 1.);
  float fade = pow(size / (size + blur), 1.7) * smoothstep(.5, 1.6, clip.w) * u_shown;
  v_color = vec4(color * fade * (1. + push * .5), 1.);
}`;

export function createScene(
  canvas: HTMLCanvasElement,
  { picture, pluck }: { picture: HTMLImageElement | null; pluck: (string: number) => void },
): Scene | null {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, powerPreference: "low-power" });
  if (!gl) return null;
  const small = window.matchMedia("(max-width: 900px), (pointer: coarse)").matches;
  const count = small ? 10000 : 18000;
  const program = build(gl, vertex, pointsFragment);

  const upload = (data: Float32Array) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return buffer;
  };
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  const seedBuffer = upload(seeds);
  const buffers: ({ place: WebGLBuffer | null; paint: WebGLBuffer | null } | undefined)[] = [];
  const drop = (i: number) => {
    const old = buffers[i];
    if (!old) return;
    gl.deleteBuffer(old.place);
    gl.deleteBuffer(old.paint);
    buffers[i] = undefined;
  };
  const shape = (i: number) => {
    const ready = buffers[i];
    if (ready) return ready;
    const made = i === 0 ? photo(count, picture) : passions[i - 1](count);
    return (buffers[i] = { place: upload(made.place), paint: upload(made.paint) });
  };
  // The particles take the photo's colors once it has arrived.
  const arrived = () => drop(0);
  picture?.addEventListener("load", arrived);

  const attribute = (name: string, buffer: WebGLBuffer | null) => {
    const location = program.at(name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 0, 0);
  };

  const screen = surface(gl, canvas, small);
  /** Where the photo sits on the canvas, in clip space. */
  let frame = { x: 0.45, y: 0, half: 0.55 };
  const measure = () => {
    if (!picture) return;
    const box = canvas.getBoundingClientRect(), at = picture.getBoundingClientRect();
    if (!box.height || !at.height) return;
    frame = {
      x: ((at.left + at.width / 2 - box.left) / box.width) * 2 - 1,
      y: 1 - ((at.top + at.height / 2 - box.top) / box.height) * 2,
      half: at.height / box.height,
    };
  };
  measure();

  /* ---- what moves ---- */
  let current = 0, target = 0, clock = 0, idle = 0;
  const swings = new Float32Array(6), press = new Float32Array(8), held = new Float32Array(8);
  const waiting: { string: number; at: number }[] = [];
  let before: [number, number] | null = null;
  const ground: Vec3 = [-1.05, FLOOR + BALL, 0.85];
  const ball: Vec3 = [...ground];
  let spin = 0, bounce = 0, shot = -1, net = 0;
  let from: Vec3 = [...ball];
  let typed = caret.length - 1, goal = typed, rest = 0, stroke = 0;
  let page = 0, turning = false;
  let next = 0, voice = 0.5;
  const stick: [number, number] = [0, 0];
  const ripple = { at: [0, 0, 0] as Vec3, age: 9 };
  let toClip = (p: Vec3): [number, number] => [p[0], p[1]];

  const wave = (at: Vec3) => { ripple.at = at; ripple.age = 0; };
  const hit = (i: number) => { held[i] = 0.16; };
  const turn = () => { if (!turning) { turning = true; page = 0; } };

  const act = (at?: [number, number]) => {
    idle = 0;
    if (current === MUSIC) {
      for (let k = 0; k < 6; k++) waiting.push({ string: k, at: clock + k * 0.045 });
      wave(strings[2][0]);
    } else if (current === COURT) {
      if (shot >= 0) return;
      from = [...ball];
      shot = 0;
    } else if (current === GAMING) {
      let nearest = next++ % 4;
      if (at) {
        const gaps = buttons.map((b) => { const q = toClip(b); return Math.hypot((q[0] - at[0]) * (screen.width / screen.height), q[1] - at[1]); });
        nearest = gaps.indexOf(Math.min(...gaps));
      }
      hit(nearest);
      wave(buttons[nearest]);
    } else if (current === CODING) {
      if (typed >= caret.length - 1) typed = 0;
      goal = Math.min(caret.length - 1, Math.ceil(typed) + 14);
      rest = 0;
      wave([0, -0.9, 0.6]);
    } else if (current === BOOKS) turn();
  };

  /** Plucks every string the pointer has just crossed. */
  const strum = ([x, y, felt]: Frame["pointer"]) => {
    if (felt < 0.25) { before = null; return; }
    const now: [number, number] = [x, y], was = before;
    before = now;
    if (!was || (was[0] === x && was[1] === y)) return;
    const side = (a: number[], b: number[], c: number[]) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    strings.forEach(([a, b], i) => {
      const p = toClip(a), q = toClip(b);
      if (side(p, q, was) === side(p, q, now) || side(was, now, p) === side(was, now, q)) return;
      swings[i] = 1;
      idle = 0;
      pluck(i);
    });
  };

  const step = ({ dt, still, time, pointer }: Frame) => {
    clock += dt;
    ripple.age += dt;
    if (!still) idle += dt;
    const fall = Math.exp(-dt * 2.6);
    for (let i = 0; i < 6; i++) swings[i] = swings[i] < 0.004 ? 0 : swings[i] * fall;
    for (let i = 0; i < 8; i++) {
      held[i] = Math.max(0, held[i] - dt);
      press[i] += ((held[i] > 0 ? 1 : 0) - press[i]) * (1 - Math.exp(-dt * 26));
      if (press[i] < 0.004) press[i] = 0;
    }
    net = net < 0.004 ? 0 : net * Math.exp(-dt * 2.4);

    while (waiting.length && waiting[0].at <= clock) {
      const { string } = waiting.shift()!;
      swings[string] = 1;
      pluck(string);
    }
    // Sung phrases, with a breath between them.
    voice = Math.max(0, Math.sin(time * 1.1)) * (0.7 + 0.3 * Math.sin(time * 7));
    if (current === MUSIC && !still && idle > 0.32) {
      idle = 0;
      swings[[0, 2, 3, 4, 5, 4, 3, 2][next++ % 8]] = 0.4;
    }

    if (shot >= 0) {
      shot += dt;
      spin -= dt * 7;
      const over: Vec3 = [rim[0], rim[1] + 0.12, rim[2]];
      if (shot < 1.05) {
        const f = shot / 1.05;
        for (let k = 0; k < 3; k++) ball[k] = blend(from[k], over[k], f);
        ball[1] += 4 * 0.95 * f * (1 - f);
      } else if (shot < 1.6) {
        if (!net) { net = 1; wave(rim); }
        const f = (shot - 1.05) / 0.55;
        ball[0] = over[0];
        ball[1] = blend(over[1], ground[1], f * f * 0.75 + f * 0.25);
        ball[2] = over[2];
      } else if (shot < 2.5) {
        const f = (shot - 1.6) / 0.9;
        for (let k = 0; k < 3; k++) ball[k] = blend(k === 1 ? ground[1] : over[k], ground[k], f);
        ball[1] += 4 * 0.5 * f * (1 - f);
      } else {
        shot = -1;
        bounce = 0;
        ball.splice(0, 3, ...ground);
      }
    } else if (!still) {
      bounce += dt * 3.3;
      ball.splice(0, 3, ground[0], ground[1] + 0.85 * Math.abs(Math.sin(bounce)), ground[2]);
      spin -= dt * 1.4;
      if (current === COURT && idle > 5) act();
    }

    const lean = pointer[2] > 0.05 ? [pointer[0] * 1.2, pointer[1] * 1.2] : still ? [0, 0] : [Math.sin(time * 1.7), Math.cos(time * 1.1)];
    const pull = 1 - Math.exp(-dt * 9);
    stick[0] += (Math.max(-1, Math.min(1, lean[0])) - stick[0]) * pull;
    stick[1] += (Math.max(-1, Math.min(1, lean[1])) - stick[1]) * pull;
    if (current === GAMING && !still && idle > 0.75) {
      idle = 0;
      hit([0, 2, 5, 1, 3, 6, 0, 7][next++ % 8]);
    }

    const all = caret.length - 1;
    if (typed < goal) {
      const was = Math.floor(typed);
      typed = Math.min(goal, typed + dt * Math.max(13, all / 2.8)); // all of it fits in one scene
      if (Math.floor(typed) > was) hit((stroke = (stroke * 5 + 3) % 8));
    } else if (current === CODING && !still) {
      rest += dt;
      if (goal < all && rest > 0.5) goal = all;
    }

    if (turning) {
      page += dt / 1.5;
      // A turned page lies exactly on the left one, so the next can start on the right.
      if (page >= 1) { page = 0; turning = false; }
    } else if (current === BOOKS && !still && idle > 2.2) { idle = 0; turn(); }
  };

  const draw = (now: Frame): Label[] => {
    screen.watch();
    const { from: first, to, mix, time, yaw, pitch, pointer, rtl, still } = now;
    if (to !== target) {
      target = to;
      if (to === CODING && !still) { typed = 0; goal = caret.length - 1; }
    }
    const settled = mix > 0.5 || first === to ? to : first;
    if (settled !== current) {
      current = settled;
      // The shot and the page turn start early enough to finish before the reel moves on.
      idle = settled === COURT ? 4.6 : settled === BOOKS ? 1.8 : 0;
      waiting.length = 0;
      before = null;
    }
    step(now);

    const { width, height, dpr } = screen;
    const aspect = width / height, stacked = width < 760;
    const room = stacked ? Math.max(1.15, 1.08 / aspect) : Math.max(1.1, 1.75 / aspect);
    const view = (i: number) => i === 0
      ? { ...shots[0], dist: FOCAL / (frame.half * 0.97), x: frame.x, y: frame.y }
      : { ...shots[i], dist: shots[i].dist * room, x: stacked ? 0 : (rtl ? -1 : 1) * 0.4, y: stacked ? 0.36 : 0 };
    const a = view(first), b = view(to);
    const t = ease(mix), rush = Math.sin(Math.PI * mix), sway = Math.sin(time * 0.22);
    const spinning = blend(a.yaw + a.sway * sway, b.yaw + b.sway * sway, t) + yaw + rush * 0.55;
    const tip = blend(a.pitch, b.pitch, t) + pitch + blend(a.sway, b.sway, t) * 0.12 * Math.sin(time * 0.31);
    const dist = blend(a.dist, b.dist, t) * (1 - 0.35 * rush);
    const x = blend(a.x, b.x, t), y = blend(a.y, b.y, t);
    const cy = Math.cos(spinning), sy = Math.sin(spinning), cx = Math.cos(tip), sx = Math.sin(tip);
    const cr = Math.cos(rush * -0.1), sr = Math.sin(rush * -0.1);

    toClip = ([px, py, pz]) => {
      const x1 = px * cy + pz * sy, z1 = pz * cy - px * sy;
      const y1 = py * cx - z1 * sx, d = dist - (py * sx + z1 * cx);
      return [((x1 * cr - y1 * sr) / aspect * FOCAL) / d + x, ((x1 * sr + y1 * cr) * FOCAL) / d + y];
    };
    if (current === MUSIC && first === to) strum(pointer);

    // The real photo stands in for its particles while it is at rest and facing us.
    // They go dark behind it, or they would glow around its outline.
    let shown = 1;
    if (picture) {
      const leaving = first === 0 ? 1 - mix * 12 : 0, coming = to === 0 && first !== 0 ? mix * 14 - 13 : 0;
      const facing = 1 - (Math.abs(yaw) + Math.abs(pitch)) * 14;
      const opacity = Math.max(0, Math.min(1, Math.max(leaving, coming), facing));
      picture.style.opacity = opacity.toFixed(3);
      if (picture.complete && picture.naturalWidth) shown = 1 - opacity * opacity;
    }

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(program.program);
    const u = program.u;
    gl.uniform4f(u("u_turn"), cy, sy, cx, sx);
    gl.uniform4f(u("u_lens"), dist, aspect, 0, dpr);
    gl.uniform4f(u("u_view"), cr, sr, x, y);
    gl.uniform1f(u("u_scale"), (FOCAL * height * dpr) / 2 * Math.sqrt(room) * (small ? 1.15 : 1));
    gl.uniform1f(u("u_mix"), mix);
    gl.uniform1f(u("u_time"), time);
    gl.uniform1f(u("u_clock"), clock % 1000);
    gl.uniform1f(u("u_aperture"), 0.03 + rush * 0.1);
    gl.uniform3f(u("u_pointer"), pointer[0], pointer[1], current === MUSIC ? 0 : pointer[2]);
    gl.uniform1fv(u("u_strings[0]"), swings);
    gl.uniform1fv(u("u_press[0]"), press);
    gl.uniform4f(u("u_ball"), ball[0], ball[1], ball[2], spin);
    gl.uniform4f(u("u_ripple"), ...ripple.at, ripple.age);
    gl.uniform2f(u("u_stick"), stick[0], stick[1]);
    gl.uniform1f(u("u_net"), net);
    gl.uniform1f(u("u_voice"), voice);
    gl.uniform1f(u("u_shown"), shown);
    gl.uniform1f(u("u_typed"), Math.floor(typed) / (caret.length - 1));
    gl.uniform3f(u("u_caret"), ...caret[Math.floor(typed)]);
    gl.uniform1f(u("u_page"), page);
    const start = shape(first), end = shape(to);
    attribute("a_place", start.place);
    attribute("a_paint", start.paint);
    attribute("b_place", end.place);
    attribute("b_paint", end.paint);
    attribute("a_seed", seedBuffer);
    gl.drawArrays(gl.POINTS, 0, count);
    return [];
  };

  return {
    resize: () => { screen.resize(); measure(); },
    prepare: () => {
      for (let i = 0; i < SCENES; i++) if (!buffers[i]) { shape(i); return true; }
      return false;
    },
    draw,
    act,
    busy: () => shot >= 0 || turning || typed < goal || net > 0 || waiting.length > 0 || ripple.age < 1.2
      || swings.some((v) => v > 0) || press.some((v) => v > 0),
    dispose: () => {
      picture?.removeEventListener("load", arrived);
      if (picture) picture.style.opacity = "";
      for (let i = 0; i < SCENES; i++) drop(i);
      gl.deleteBuffer(seedBuffer);
      gl.deleteProgram(program.program);
    },
  };
}
