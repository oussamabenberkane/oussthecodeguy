// The warrior as a puppet: joint angles for each stance, the order they are played
// in, and the cloth that trails behind. Original characters, drawn from nothing but
// these numbers: a desert prince with two curved blades (Warrior Within) and a man
// in a long coat with two pistols (Max Payne).
//
// Units: the figure stands about 1 tall on y = 0 and faces left, toward the page.
// Angles are in degrees from straight down, positive toward the front; 180 is up.

export type Costume = "desert" | "noir";
export type Mood = "watch" | "fight" | "rest";
export type Point = [number, number];

// lean head | front thigh shin | back thigh shin | front arm fore blade | back arm fore blade | tilt lift
export type Pose = readonly number[];

const desert = {
  watch: [6, 4, 16, 6, -14, -24, 34, 48, 14, -16, 6, -34, 0, 0],
  guard: [10, 6, 34, -4, -28, -40, 42, 84, 112, -34, 24, -58, 0, 0],
  windup: [-14, -4, 30, -8, -34, -48, -128, -168, -236, 64, 108, 118, 0, 0],
  strike: [34, 20, 66, 4, -40, -54, 92, 88, 76, -62, -48, -78, 0, 0],
  follow: [42, 30, 62, -2, -42, -58, 38, 16, -38, -88, -96, -112, 0, 0],
  high: [-6, -2, 14, 2, -24, -30, 148, 176, 124, 82, 96, 92, 0, 0],
  sweep: [28, 16, 74, -12, -12, -82, 78, 58, 102, -86, -100, -108, 0, 0],
  lunge: [30, 14, 78, 12, -46, -60, 88, 92, 94, 30, 70, 130, 0, 0],
  kneel: [24, 34, 86, -6, 8, -88, 46, 40, 6, 12, 44, 40, 0, 0],
  leap: [30, 20, 92, -20, -10, -86, -150, -178, -214, -96, -106, -128, 8, 0.14],
} satisfies Record<string, Pose>;

const noir: Record<keyof typeof desert, Pose> = {
  watch: [3, 8, 10, 3, -10, -14, 8, 14, 14, -10, -4, 2, 0, 0],
  guard: [6, 4, 26, -2, -22, -32, 44, 112, 176, 20, 118, 172, 0, 0],
  windup: [-10, -4, 22, -4, -28, -36, 140, 176, 180, -40, 20, 40, 0, 0],
  strike: [10, 6, 46, 2, -34, -44, 92, 92, 91, 82, 88, 89, 0, 0],
  follow: [-6, 0, 34, -2, -30, -38, 98, 98, 97, -88, -90, -90, 0, 0],
  high: [-4, -4, 14, 2, -20, -26, 116, 118, 118, 62, 66, 66, 0, 0],
  sweep: [22, 10, 72, -14, -12, -80, 86, 90, 90, -96, -96, -96, 0, 0],
  lunge: [14, 6, 52, 4, -40, -50, 72, 72, 72, -60, 36, 110, 0, 0],
  kneel: [20, 32, 86, -6, 8, -88, 34, 56, 12, 4, 20, 8, 0, 0],
  leap: [-52, 30, 40, 22, 6, -16, 118, 118, 118, 98, 100, 100, -14, 0.2],
};

export const POSES: Record<Costume, Record<keyof typeof desert, Pose>> = { desert, noir };

type Name = keyof typeof desert;
/** [stance, seconds to reach it, seconds to hold it]. */
type Step = readonly [Name, number, number];

export const SCRIPTS: Record<Mood, readonly Step[]> = {
  watch: [["watch", 1.6, 6], ["guard", 1.8, 2.5]],
  rest: [["kneel", 1.4, 60]],
  fight: [
    ["guard", 1.4, 0.7],
    ["windup", 1.6, 0.35],
    ["strike", 0.42, 0.9],
    ["follow", 0.9, 0.5],
    ["high", 1.5, 0.7],
    ["sweep", 0.55, 1.1],
    ["guard", 1.3, 0.3],
    ["lunge", 0.5, 1.2],
  ],
};

/** One hard blow in slow motion, when a task is done. */
export const BLOW: readonly Step[] = [
  ["windup", 0.45, 0.2],
  ["leap", 0.5, 0.55],
  ["strike", 0.16, 0.9],
  ["follow", 0.8, 0.5],
];

const rad = (deg: number) => (deg * Math.PI) / 180;
/** A step of `length` at an angle from straight down, toward the front (left). */
const go = (from: Point, angle: number, length: number): Point => [
  from[0] - Math.sin(rad(angle)) * length,
  from[1] - Math.cos(rad(angle)) * length,
];

export interface Skeleton {
  hip: Point;
  chest: Point;
  neck: Point;
  head: Point;
  legs: { knee: Point; foot: Point }[]; // front, back
  arms: { shoulder: Point; elbow: Point; hand: Point; blade: number }[];
}

export function skeleton(p: Pose, breath: number): Skeleton {
  const [lean, nod, tf, sf, tb, sb, af, ff, bf, ab, fb, bb, tilt, lift] = p;
  const thighs = [
    [tf, sf],
    [tb, sb],
  ];
  // The lowest foot (or knee) rests on the ground.
  const drop = Math.max(
    ...thighs.map(([t, s]) => Math.max(Math.cos(rad(t)) * 0.25 + Math.cos(rad(s)) * 0.25, Math.cos(rad(t)) * 0.25)),
  );
  const hip: Point = [0.04, drop + 0.02 + lift];
  const up = 180 - lean - tilt;
  const chest = go(hip, up, 0.22 + breath * 0.004);
  const neck = go(hip, up, 0.3 + breath * 0.006);
  const head = go(neck, 180 - lean - nod * 0.6, 0.085);
  const legs = thighs.map(([t, s], i) => {
    const knee = go([hip[0] + (i ? 0.025 : -0.02), hip[1]], t + tilt, 0.25);
    return { knee, foot: go(knee, s + tilt, 0.25) };
  });
  const arms = [
    [af, ff, bf],
    [ab, fb, bb],
  ].map(([a, f, blade], i) => {
    const shoulder: Point = [neck[0] + (i ? 0.045 : -0.035), neck[1] - 0.035];
    const elbow = go(shoulder, a + breath * 0.8, 0.165);
    return { shoulder, elbow, hand: go(elbow, f + breath, 0.155), blade: blade + breath * 0.7 };
  });
  return { hip, chest, neck, head, legs, arms };
}

export const along = go;

/** Plays a script: eases from where the puppet is to each stance in turn. */
export function player() {
  let pose = [...POSES.desert.watch];
  let from = pose;
  let script: readonly Step[] = SCRIPTS.watch;
  let step = 0;
  let t = 0;
  let once = false;
  let after: Mood = "watch";
  const begin = (next: readonly Step[], single: boolean) => {
    script = next;
    once = single;
    step = 0;
    t = 0;
    from = [...pose];
  };
  return {
    mood(mood: Mood) {
      after = mood;
      if (!once) begin(SCRIPTS[mood], false);
    },
    blow: () => begin(BLOW, true),
    get striking() {
      return once;
    },
    advance(dt: number, costume: Costume): Pose {
      t += dt;
      const [name, reach, hold] = script[step];
      const to = POSES[costume][name];
      const k = Math.min(1, t / reach);
      // Slow to leave, quick through the middle: the weight of a real swing.
      const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      pose = from.map((v, i) => v + (to[i] - v) * e);
      if (t >= reach + hold) {
        if (once && step === script.length - 1) {
          once = false;
          begin(SCRIPTS[after], false);
        } else {
          step = (step + 1) % script.length;
          t = 0;
          from = [...pose];
        }
      }
      return pose;
    },
    /** Without motion: the one stance that says how things stand. */
    still(costume: Costume): Pose {
      pose = [...POSES[costume][after === "rest" ? "kneel" : after === "fight" ? "guard" : "watch"]];
      return pose;
    },
  };
}

/** A strip of cloth: points that fall, trail and flap, pinned at one end. */
export function cloth(count: number, length: number, gravity: number, lift: number) {
  const points: Point[] = Array.from({ length: count }, (_, i) => [i * length * 0.8, 0.5 - i * length * 0.5]);
  const last: Point[] = points.map((p) => [p[0], p[1]]);
  let placed = false;
  return {
    points,
    move(anchor: Point, dt: number, time: number) {
      if (!placed) {
        points.forEach((p, i) => {
          p[0] = anchor[0] + i * length * 0.7;
          p[1] = anchor[1] - i * length * 0.7;
          last[i] = [p[0], p[1]];
        });
        placed = true;
      }
      points[0][0] = anchor[0];
      points[0][1] = anchor[1];
      for (let i = 1; i < count; i++) {
        const p = points[i];
        const vx = (p[0] - last[i][0]) * 0.93;
        const vy = (p[1] - last[i][1]) * 0.93;
        last[i] = [p[0], p[1]];
        const gust = lift * (1 + 0.5 * Math.sin(time * 1.7 + i * 0.4) + 0.3 * Math.sin(time * 4.3 - i * 0.9));
        const flap = 0.9 * Math.sin(time * 6 - i * 1.3);
        p[0] += vx + gust * dt * dt;
        p[1] += vy + (flap * lift * 0.25 - gravity) * dt * dt;
        if (p[1] < 0.01) p[1] = 0.01;
      }
      for (let pass = 0; pass < 3; pass++)
        for (let i = 1; i < count; i++) {
          const a = points[i - 1];
          const b = points[i];
          const dx = b[0] - a[0];
          const dy = b[1] - a[1];
          const d = Math.hypot(dx, dy) || 1;
          b[0] = a[0] + (dx / d) * length;
          b[1] = a[1] + (dy / d) * length;
        }
    },
  };
}
