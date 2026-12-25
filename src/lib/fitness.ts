// Everything the fitness module knows without a database: the built-in weeks, the
// drills, how records and jump heights are worked out, and what a valid week looks
// like. Shared by the server, the browser and the coach.

import { addDays, asDay } from "./work";

// ── words ────────────────────────────────────────────────────────────────────

export const KINDS = { gym: "Gym", court: "Court", game: "Game", mobility: "Mobility", rest: "Rest" } as const;
export type DayKind = keyof typeof KINDS;

export const GOALS = {
  jump: "Jump higher, play better",
  muscle: "Build muscle",
  lean: "Lose fat, get fitter",
  balanced: "Balanced",
} as const;
export type Goal = keyof typeof GOALS;

export const MUSCLES = {
  quads: "Quads",
  hamstrings: "Hamstrings and glutes",
  calves: "Calves",
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  arms: "Arms",
  core: "Core",
  jumps: "Jumps",
  court: "Court",
  mobility: "Mobility",
} as const;
export type Muscle = keyof typeof MUSCLES;

/** Counted in the weekly chart. Court work and stretching aren't sets for a muscle. */
export const TRAINED: Muscle[] = ["quads", "hamstrings", "calves", "chest", "back", "shoulders", "arms", "core", "jumps"];

export const FEELS = ["Dead legs", "Heavy", "Fine", "Good", "Flying"] as const;
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

const has = <T extends object>(labels: T, v: unknown): v is keyof T => typeof v === "string" && Object.hasOwn(labels, v);
export const isGoal = (v: unknown): v is Goal => has(GOALS, v);

export const weekdayOf = (day: string): number => new Date(`${day}T00:00:00Z`).getUTCDay();
/** Weeks start on Sunday, as in the rest of the admin. */
export const weekStart = (day: string): string => addDays(day, -weekdayOf(day));

// ── drills ───────────────────────────────────────────────────────────────────

export const SKILLS = {
  handles: "Handles",
  finishing: "Finishing",
  shooting: "Shooting",
  defence: "Defence",
  conditioning: "Conditioning",
} as const;
export type Skill = keyof typeof SKILLS;

export interface Drill {
  id: string;
  name: string;
  skill: Skill;
  rounds: number;
  work: number;
  rest: number;
  cue: string;
}

const drill = (id: string, name: string, skill: Skill, rounds: number, work: number, rest: number, cue: string): Drill => ({
  id, name, skill, rounds, work, rest, cue,
});

export const DRILLS: Drill[] = [
  drill("pound", "Pound dribbles", "handles", 4, 30, 15, "Two rounds each hand. Ball below the knee, eyes on the rim."),
  drill("cross", "Crossover, between, behind", "handles", 4, 40, 20, "One of each, without stopping. Sell it with the shoulders."),
  drill("two-ball", "Two-ball dribble", "handles", 4, 30, 20, "Together first, then alternating. One ball? Do weak hand only."),
  drill("change", "Change of pace, full court", "handles", 4, 45, 30, "Slow to half court, explode past an imaginary defender."),
  drill("mikan", "Alternating close layups", "finishing", 3, 45, 20, "Left side, right side, never let the ball drop below your chin."),
  drill("euro", "Two-step finishes", "finishing", 4, 40, 25, "Long first step, short second. Finish high off the glass."),
  drill("weak", "Weak-hand layups", "finishing", 3, 45, 20, "Weak hand only, from the elbow. Jump off the opposite foot."),
  drill("contact", "Power finishes", "finishing", 4, 30, 30, "Two-foot stop, ball fake, go up strong through contact."),
  drill("form", "Close-range form shots", "shooting", 3, 60, 15, "One hand, one metre out. Hold the follow-through."),
  drill("spot", "Five-spot jumpers", "shooting", 5, 60, 20, "One spot per round. Move on when the round ends."),
  drill("pull-up", "One-dribble pull-ups", "shooting", 4, 45, 25, "Hard dribble, stop on balance, straight up and down."),
  drill("free", "Free throws when tired", "shooting", 3, 60, 0, "Same routine every time. Breathe out before the shot."),
  drill("slides", "Lane slides", "defence", 4, 30, 30, "Stay low, never cross your feet, hands active."),
  drill("closeout", "Closeouts", "defence", 4, 30, 25, "Sprint, chop the last three steps, one hand high."),
  drill("box", "Jump, land, jump again", "defence", 3, 30, 30, "Go up twice for the same rebound. Land soft."),
  drill("lines", "Line sprints", "conditioning", 4, 40, 50, "Free-throw line, half, far line, baseline. Touch each one."),
  drill("break", "Fast-break layups", "conditioning", 4, 45, 45, "Full court and finish. The clock doesn't wait for a miss."),
  drill("rope", "Quick feet", "conditioning", 4, 40, 20, "Skipping rope, or line hops without one."),
];
export const findDrill = (id: string) => DRILLS.find((d) => d.id === id);

/** Seconds a drill takes. The last round has no rest after it. */
export const drillSeconds = (d: Drill): number => d.rounds * d.work + (d.rounds - 1) * d.rest;

export const PRESETS: { name: string; drills: string[] }[] = [
  { name: "Quick session", drills: ["pound", "cross", "mikan", "spot"] },
  { name: "Guard work", drills: ["cross", "change", "pull-up", "euro", "free"] },
  { name: "At the rim", drills: ["mikan", "euro", "weak", "contact", "box"] },
  { name: "Lungs and legs", drills: ["rope", "slides", "lines", "break", "free"] },
];

// ── the week ─────────────────────────────────────────────────────────────────

export interface Item {
  name: string;
  sets: number;
  /** Repetitions, or seconds when `unit` is "sec". */
  reps: number;
  unit: "reps" | "sec";
  muscle: Muscle;
  /** Done with a load worth writing down. */
  weight: boolean;
  /** Leaves the legs tired the next day. */
  heavy: boolean;
  drill?: string;
}
export interface PlanDay {
  kind: DayKind;
  title: string;
  items: Item[];
}

const lift = (name: string, muscle: Muscle, sets: number, reps: number, heavy = false): Item => ({
  name, sets, reps, unit: "reps", muscle, weight: true, heavy,
});
const body = (name: string, muscle: Muscle, sets: number, reps: number, unit: Item["unit"] = "reps"): Item => ({
  name, sets, reps, unit, muscle, weight: false, heavy: false,
});
export const drillItem = (id: string): Item => {
  const d = findDrill(id)!;
  return { name: d.name, sets: d.rounds, reps: d.work, unit: "sec", muscle: "court", weight: false, heavy: false, drill: id };
};
const court = (title: string, ...ids: string[]): PlanDay => ({ kind: "court", title, items: ids.map(drillItem) });
const rest: PlanDay = { kind: "rest", title: "Rest", items: [] };
const game: PlanDay = { kind: "game", title: "Game day", items: [body("Warm-up: ankles, hips, build-up runs", "mobility", 1, 480, "sec")] };
const mobility: PlanDay = {
  kind: "mobility",
  title: "Loosen up",
  items: [
    body("Couch stretch, each side", "mobility", 2, 60, "sec"),
    body("Ankle rocks against a wall", "mobility", 2, 12),
    body("90/90 hip switches", "mobility", 2, 10),
    body("Hang from a bar", "mobility", 3, 30, "sec"),
  ],
};

const strongLegs: PlanDay = {
  kind: "gym",
  title: "Strong legs",
  items: [
    body("Box jump", "jumps", 4, 3),
    lift("Back squat", "quads", 4, 5, true),
    lift("Romanian deadlift", "hamstrings", 3, 8, true),
    lift("Split squat", "quads", 3, 8, true),
    lift("Standing calf raise", "calves", 4, 12),
    body("Copenhagen plank, each side", "core", 3, 20, "sec"),
  ],
};
const upper: PlanDay = {
  kind: "gym",
  title: "Upper body",
  items: [
    lift("Bench press", "chest", 4, 6),
    body("Pull-up", "back", 4, 6),
    lift("Overhead press", "shoulders", 3, 8),
    lift("One-arm row", "back", 3, 10),
    lift("Face pull", "shoulders", 3, 15),
    body("Dead bug", "core", 3, 10),
  ],
};
const power: PlanDay = {
  kind: "gym",
  title: "Take-off power",
  items: [
    body("Approach jump", "jumps", 5, 2),
    lift("Trap bar jump", "jumps", 4, 4),
    lift("Kettlebell swing", "hamstrings", 4, 10),
    lift("Push press", "shoulders", 4, 4),
    body("Pogo hops", "calves", 3, 20),
    body("Side plank, each side", "core", 3, 30, "sec"),
  ],
};
const pushDay: PlanDay = {
  kind: "gym",
  title: "Push",
  items: [
    lift("Bench press", "chest", 4, 8),
    lift("Incline dumbbell press", "chest", 3, 10),
    lift("Overhead press", "shoulders", 3, 8),
    lift("Lateral raise", "shoulders", 4, 15),
    lift("Triceps pushdown", "arms", 3, 12),
  ],
};
const pullDay: PlanDay = {
  kind: "gym",
  title: "Pull",
  items: [
    body("Pull-up", "back", 4, 8),
    lift("Barbell row", "back", 4, 8),
    lift("Lat pulldown", "back", 3, 12),
    lift("Face pull", "shoulders", 3, 15),
    lift("Biceps curl", "arms", 4, 10),
  ],
};
const legVolume: PlanDay = {
  kind: "gym",
  title: "Legs",
  items: [
    lift("Back squat", "quads", 4, 8, true),
    lift("Romanian deadlift", "hamstrings", 4, 8, true),
    lift("Leg press", "quads", 3, 12, true),
    lift("Leg curl", "hamstrings", 3, 12),
    lift("Standing calf raise", "calves", 4, 12),
  ],
};
const fullBody = (title: string, ...items: Item[]): PlanDay => ({ kind: "gym", title, items });
const fullA = fullBody(
  "Full body A",
  lift("Goblet squat", "quads", 3, 12),
  lift("Bench press", "chest", 3, 10),
  lift("One-arm row", "back", 3, 12),
  lift("Kettlebell swing", "hamstrings", 4, 15),
  body("Plank", "core", 3, 40, "sec"),
);
const fullB = fullBody(
  "Full body B",
  lift("Romanian deadlift", "hamstrings", 3, 10, true),
  lift("Overhead press", "shoulders", 3, 10),
  lift("Lat pulldown", "back", 3, 12),
  lift("Step-up", "quads", 3, 10),
  lift("Farmer's walk", "core", 4, 20),
);

/** Sunday first. Heavy legs always have at least a day between them and the game. */
const WEEKS: Record<Goal, PlanDay[]> = {
  jump: [strongLegs, court("Handles and finishing", "pound", "cross", "mikan", "euro", "free"), upper, rest, power, mobility, game],
  muscle: [legVolume, pushDay, pullDay, rest, fullBody("Arms and shoulders", ...pushDay.items.slice(2), ...pullDay.items.slice(3)), rest,
    court("Skills and shots", "cross", "spot", "pull-up", "free")],
  lean: [fullA, court("Lungs and legs", "rope", "slides", "lines", "free"), fullB, rest, fullA, court("Run the floor", "change", "break", "closeout", "free"), rest],
  balanced: [strongLegs, court("Handles and shots", "pound", "cross", "spot", "free"), mobility, upper, rest, court("At the rim", "mikan", "weak", "contact", "slides"), rest],
};
export const defaultWeek = (goal: Goal): PlanDay[] => structuredClone(WEEKS[goal]);

/** Everything the editor offers by name, with its muscle and a sensible size. */
export const CATALOGUE: Item[] = [
  ...new Map(
    [...Object.values(WEEKS).flat().flatMap((d) => d.items).filter((i) => !i.drill),
      lift("Front squat", "quads", 4, 5, true),
      lift("Deadlift", "hamstrings", 3, 5, true),
      lift("Trap bar deadlift", "hamstrings", 4, 4, true),
      lift("Hip thrust", "hamstrings", 4, 8, true),
      body("Nordic curl", "hamstrings", 3, 5),
      body("Depth jump", "jumps", 4, 3),
      lift("Power clean", "jumps", 5, 3),
      lift("Seated calf raise", "calves", 4, 15),
      lift("Dumbbell bench press", "chest", 3, 10),
      body("Push-up", "chest", 3, 15),
      body("Dip", "chest", 3, 8),
      lift("Hammer curl", "arms", 3, 12),
      body("Hanging knee raise", "core", 3, 12),
    ].map((i) => [i.name, i]),
  ).values(),
].sort((a, b) => a.name.localeCompare(b.name));

const oneLine = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const whole = (v: unknown, min: number, max: number): number | null => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

export function cleanItem(raw: unknown): Item | null {
  const i = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (typeof i.drill === "string") return findDrill(i.drill) ? drillItem(i.drill) : null;
  const name = oneLine(i.name, 80);
  const sets = whole(i.sets, 1, 20);
  const unit = i.unit === "sec" ? "sec" : "reps";
  const reps = whole(i.reps, 1, unit === "sec" ? 3600 : 100);
  if (!name || !sets || !reps) return null;
  return { name, sets, reps, unit, muscle: has(MUSCLES, i.muscle) ? i.muscle : "core", weight: i.weight === true, heavy: i.heavy === true };
}

/** Seven valid days, or null. An exercise listed twice in a day is kept once. */
export function cleanWeek(raw: unknown): PlanDay[] | null {
  if (!Array.isArray(raw) || raw.length !== 7) return null;
  const days = raw.map((value): PlanDay | null => {
    const d = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
    if (!has(KINDS, d.kind)) return null;
    const items = (Array.isArray(d.items) ? d.items : []).slice(0, 14).map(cleanItem).filter((i) => i !== null);
    return {
      kind: d.kind,
      title: oneLine(d.title, 60) || KINDS[d.kind],
      items: d.kind === "rest" ? [] : [...new Map(items.map((i) => [i.name, i])).values()],
    };
  });
  return days.every((d) => d !== null) ? days : null;
}

/** Days with heavy leg work right before a game, Saturday into Sunday included. */
export const legsBeforeGame = (week: PlanDay[]): number[] =>
  week.flatMap((d, i) => (d.items.some((x) => x.heavy) && week[(i + 1) % 7].kind === "game" ? [i] : []));

/** A day training can be written on: today, or up to two weeks back. */
export function loggable(v: unknown, today: string): string | null {
  const day = asDay(v);
  return day && day <= today && day >= addDays(today, -14) ? day : null;
}

// ── what was done ────────────────────────────────────────────────────────────

export interface Session {
  id: string;
  day: string;
  weekday: number | null;
  kind: DayKind;
  title: string;
  seconds: number | null;
  feel: number | null;
  note: string | null;
  done: boolean;
}
export interface DoneSet {
  session_id: string;
  day: string;
  exercise: string;
  muscle: Muscle;
  sets: number;
  reps: number;
  unit: "reps" | "sec";
  weight_kg: number | null;
}
export interface Weight {
  day: string;
  kg: number;
}

/** Estimated one-rep max (Epley). Past 12 reps the estimate says little, so there is none. */
export function oneRepMax(kg: number | null, reps: number): number | null {
  if (!kg || reps < 1 || reps > 12) return null;
  return reps === 1 ? kg : kg * (1 + reps / 30);
}

export interface LiftRecord {
  exercise: string;
  /** Best estimate for each day it was done, oldest first. */
  days: { day: string; max: number }[];
  best: { day: string; max: number; kg: number; reps: number };
}
/** Records by exercise, the most recently broken one first. */
export function liftRecords(sets: DoneSet[]): LiftRecord[] {
  const byName = new Map<string, LiftRecord>();
  for (const s of [...sets].sort((a, b) => a.day.localeCompare(b.day))) {
    const max = s.unit === "reps" ? oneRepMax(s.weight_kg, s.reps) : null;
    if (max === null) continue;
    const mark = { day: s.day, max, kg: s.weight_kg!, reps: s.reps };
    const r = byName.get(s.exercise);
    if (!r) {
      byName.set(s.exercise, { exercise: s.exercise, days: [{ day: s.day, max }], best: mark });
      continue;
    }
    const last = r.days.at(-1)!;
    if (last.day === s.day) last.max = Math.max(last.max, max);
    else r.days.push({ day: s.day, max });
    if (max > r.best.max) r.best = mark;
  }
  return [...byName.values()].sort((a, b) => b.best.day.localeCompare(a.best.day) || a.exercise.localeCompare(b.exercise));
}

/** Sets per muscle between two days, both counted. */
export function setsByMuscle(sets: DoneSet[], from: string, to: string): { muscle: Muscle; sets: number }[] {
  return TRAINED.map((muscle) => ({
    muscle,
    sets: sets.filter((s) => s.muscle === muscle && s.day >= from && s.day <= to).reduce((n, s) => n + s.sets, 0),
  }));
}

// ── jump and speed ───────────────────────────────────────────────────────────

export const TESTS = {
  vertical: { label: "Standing jump", unit: "cm", higher: true, min: 10, max: 150, how: "Both feet still, one arm up. Measure from your standing reach." },
  approach: { label: "Running jump", unit: "cm", higher: true, min: 10, max: 160, how: "Two or three steps, then up. Measure from your standing reach." },
  sprint: { label: "20 m sprint", unit: "s", higher: false, min: 2, max: 10, how: "From a standing start. Best of three." },
  agility: { label: "Lane agility", unit: "s", higher: false, min: 7, max: 30, how: "Once around the key: sprint, slide, backpedal, slide, then back." },
} as const;
export type TestKind = keyof typeof TESTS;
export const isTest = (v: unknown): v is TestKind => has(TESTS, v);
export const RIM = 305;

export interface Test {
  id: string;
  day: string;
  kind: TestKind;
  value: number;
}
export function bestTest(tests: Test[], kind: TestKind): Test | null {
  const { higher } = TESTS[kind];
  return tests
    .filter((t) => t.kind === kind)
    .reduce<Test | null>((best, t) => (!best || (higher ? t.value > best.value : t.value < best.value) ? t : best), null);
}

// ── games ────────────────────────────────────────────────────────────────────

export const STATS = { points: "Points", rebounds: "Rebounds", assists: "Assists", steals: "Steals", blocks: "Blocks" } as const;
export type Stat = keyof typeof STATS;
export const STAT_KEYS = Object.keys(STATS) as Stat[];

export interface Game extends Record<Stat, number> {
  id: string;
  day: string;
  won: boolean | null;
  feel: number | null;
  note: string | null;
}
export const averages = (games: Game[]): Record<Stat, number> =>
  Object.fromEntries(STAT_KEYS.map((k) => [k, games.length ? games.reduce((n, g) => n + g[k], 0) / games.length : 0])) as Record<Stat, number>;

// ── the coach, and everything together ───────────────────────────────────────

export interface Review {
  review: string;
  focus: string[];
  /** Why the week changes, in a sentence. */
  reason: string;
  days: PlanDay[];
}
export interface Settings {
  goal: Goal;
  reach_cm: number | null;
  target_cm: number;
}
export interface Fitness {
  today: string;
  settings: Settings;
  week: PlanDay[];
  sessions: Session[];
  sets: DoneSet[];
  weights: Weight[];
  tests: Test[];
  games: Game[];
  review: (Review & { day: string }) | null;
}
