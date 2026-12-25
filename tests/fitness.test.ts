import { describe, expect, it } from "vitest";
import {
  averages, bestTest, cleanWeek, defaultWeek, DRILLS, drillSeconds, findDrill, GOALS, legsBeforeGame, liftRecords, loggable, oneRepMax,
  PRESETS, setsByMuscle, weekStart, type DoneSet, type Fitness, type Game, type Goal,
} from "@/lib/fitness";
import { coachInput, parseReview } from "@/lib/fitness-ai";

const goals = Object.keys(GOALS) as Goal[];
const set = (over: Partial<DoneSet>): DoneSet => ({
  session_id: "s", day: "2026-12-20", exercise: "Back squat", muscle: "quads", sets: 4, reps: 5, unit: "reps", weight_kg: 100, ...over,
});

describe("the built-in weeks", () => {
  it.each(goals)("%s is valid, rests, and keeps heavy legs away from games", (goal) => {
    const week = defaultWeek(goal);
    expect(cleanWeek(week)).toEqual(week);
    expect(legsBeforeGame(week)).toEqual([]);
    expect(week.some((d) => d.kind === "rest")).toBe(true);
  });

  it("gives the goals the days they promise", () => {
    const count = (goal: Goal, ...kinds: string[]) => defaultWeek(goal).filter((d) => kinds.includes(d.kind)).length;
    expect([count("jump", "gym"), count("jump", "court", "game")]).toEqual([3, 2]);
    expect([count("muscle", "gym"), count("muscle", "court")]).toEqual([4, 1]);
    expect([count("lean", "gym"), count("lean", "court")]).toEqual([3, 2]);
    expect([count("balanced", "gym"), count("balanced", "court"), count("balanced", "mobility")]).toEqual([2, 2, 1]);
  });

  it("hands out copies, so an edit never changes the original", () => {
    defaultWeek("jump")[0].items.length = 0;
    expect(defaultWeek("jump")[0].items.length).toBeGreaterThan(0);
  });
});

describe("a week from outside", () => {
  it("needs seven days of a known kind", () => {
    const week = defaultWeek("jump");
    expect(cleanWeek(week.slice(1))).toBeNull();
    expect(cleanWeek([{ ...week[0], kind: "toString" }, ...week.slice(1)])).toBeNull();
    expect(cleanWeek("week")).toBeNull();
  });

  it("drops what isn't an exercise, repeats, and work on a rest day", () => {
    const [first, ...others] = defaultWeek("jump");
    const good = first.items[0];
    const week = cleanWeek([{ kind: "gym", title: " ", items: [good, good, { name: "x", sets: 0, reps: 5 }, { drill: "nope" }, null] }, ...others])!;
    expect(week[0]).toEqual({ kind: "gym", title: "Gym", items: [good] });
    expect(cleanWeek([{ ...first, kind: "rest" }, ...others])![0].items).toEqual([]);
  });

  it("sees heavy legs before a game, also from Saturday to Sunday", () => {
    const week = defaultWeek("jump");
    [week[5], week[0]] = [week[0], week[5]];
    expect(legsBeforeGame(week)).toEqual([5]);
    const turned = [...week.slice(6), ...week.slice(0, 6)];
    expect(legsBeforeGame(turned)).toEqual([6]);
  });
});

describe("drills", () => {
  it("have their own ids, and the presets only use ones that exist", () => {
    expect(new Set(DRILLS.map((d) => d.id)).size).toBe(DRILLS.length);
    for (const id of PRESETS.flatMap((p) => p.drills)) expect(findDrill(id), id).toBeDefined();
  });
  it("don't count a rest after the last round", () => {
    expect(drillSeconds(findDrill("pound")!)).toBe(4 * 30 + 3 * 15);
  });
});

describe("records", () => {
  it("estimates a one-rep max only where the estimate means something", () => {
    expect(oneRepMax(100, 1)).toBe(100);
    expect(oneRepMax(100, 6)).toBeCloseTo(120);
    expect(oneRepMax(100, 13)).toBeNull();
    expect(oneRepMax(null, 5)).toBeNull();
  });

  it("keeps the best of each day and the day a record fell", () => {
    const [squat, press] = liftRecords([
      set({ day: "2026-12-20", weight_kg: 105 }),
      set({ day: "2026-12-06", weight_kg: 100 }),
      set({ day: "2026-12-13", weight_kg: 110 }),
      set({ day: "2026-12-01", exercise: "Overhead press", weight_kg: 40 }),
      set({ exercise: "Pull-up", weight_kg: null }),
      set({ exercise: "Loaded carry", unit: "sec" }),
    ]);
    expect(squat).toMatchObject({ exercise: "Back squat", best: { day: "2026-12-13", kg: 110, reps: 5 } });
    expect(squat.days.map((d) => d.day)).toEqual(["2026-12-06", "2026-12-13", "2026-12-20"]);
    expect(press.exercise).toBe("Overhead press");
  });

  it("knows that a faster sprint is a smaller number", () => {
    const tests = [3.4, 3.2, 3.3].map((value, i) => ({ id: String(i), day: `2026-12-0${i + 1}`, kind: "sprint" as const, value }));
    expect(bestTest(tests, "sprint")?.value).toBe(3.2);
    expect(bestTest(tests, "vertical")).toBeNull();
  });

  it("adds up sets by muscle, first and last day included", () => {
    const sets = [set({ day: "2026-12-20" }), set({ day: "2026-12-26", sets: 3 }), set({ day: "2026-12-27" }), set({ muscle: "court" })];
    const found = setsByMuscle(sets, "2026-12-20", "2026-12-26");
    expect(found.find((m) => m.muscle === "quads")?.sets).toBe(7);
    expect(found.some((m) => m.muscle === "court")).toBe(false);
  });

  it("averages games, and none at all", () => {
    const game = (points: number) => ({ points, rebounds: 1, assists: 2, steals: 0, blocks: 0 }) as Game;
    expect(averages([game(10), game(15)]).points).toBe(12.5);
    expect(averages([]).points).toBe(0);
  });
});

it("weeks start on Sunday, and training is logged up to two weeks back", () => {
  expect(weekStart("2026-12-25")).toBe("2026-12-20");
  expect(weekStart("2026-12-20")).toBe("2026-12-20");
  expect(loggable("2026-12-11", "2026-12-25")).toBe("2026-12-11");
  expect(loggable("2026-12-10", "2026-12-25")).toBeNull();
  expect(loggable("2026-12-26", "2026-12-25")).toBeNull();
});

describe("the coach", () => {
  const data: Fitness = {
    today: "2026-12-25", settings: { goal: "jump", reach_cm: 238, target_cm: 305 }, week: defaultWeek("jump"),
    sessions: [
      { id: "s", day: "2026-12-20", weekday: 0, kind: "gym", title: "Strong legs", seconds: null, feel: 1, note: "knee felt sore", done: true },
      { id: "old", day: "2026-12-10", weekday: 4, kind: "gym", title: "Long ago", seconds: null, feel: 5, note: null, done: true },
    ],
    sets: [set({})], weights: [{ day: "2026-12-24", kg: 78.5 }], tests: [], games: [], review: null,
  };
  const answer = (days: unknown) => JSON.stringify({ review: "Good week.", focus: ["Sleep more", "", 4], reason: "Same again.", days });

  it("is told the last seven days and nothing older", () => {
    const input = coachInput(data);
    expect(input).toContain('Sunday: Strong legs, felt: dead legs, note: "knee felt sore". Done: Back squat 4x5 at 100 kg');
    expect(input).toContain("2026-12-24: 78.5 kg");
    expect(input).not.toContain("Long ago");
  });

  it("is read when its week holds up", () => {
    expect(parseReview("```json\n" + answer(data.week) + "\n```")).toEqual({ review: "Good week.", focus: ["Sleep more"], reason: "Same again.", days: data.week });
  });

  it("is refused when the week is broken, empty, or tires the legs before a game", () => {
    const clash = [...data.week];
    [clash[5], clash[0]] = [clash[0], clash[5]];
    const empty = data.week.map(() => ({ kind: "rest", title: "Rest", items: [] }));
    for (const days of [clash, empty, data.week.slice(1), null]) expect(parseReview(answer(days))).toBeNull();
    expect(parseReview("I can't do that.")).toBeNull();
  });
});
