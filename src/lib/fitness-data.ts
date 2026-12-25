import "server-only";

// Reads for the fitness page. It is one person's log, a few rows a day, so the page
// gets all of it at once and its tabs switch without asking the server again.

import type { database } from "./database";
import { cleanWeek, defaultWeek, type DoneSet, type Fitness, type Game, type PlanDay, type Review, type Session, type Settings, type Test, type Weight } from "./fitness";
import { dayKey } from "./timezone";

export type Db = NonNullable<ReturnType<typeof database>>;

export async function fitnessSettings(db: Db): Promise<Settings> {
  const [row] = await db<Settings[]>`
    select goal, reach_cm::float8 as reach_cm, target_cm::float8 as target_cm from fit_settings`;
  return row ?? { goal: "jump", reach_cm: null, target_cm: 305 };
}

/** The edited week, or the built-in one for the goal until something is saved. */
export async function fitnessWeek(db: Db, settings: Settings): Promise<PlanDay[]> {
  const rows = await db<PlanDay[]>`select kind, title, items from fit_plan order by weekday`;
  return cleanWeek([...rows]) ?? defaultWeek(settings.goal);
}

export async function loadFitness(db: Db): Promise<Fitness> {
  const settings = await fitnessSettings(db);
  const [week, sessions, sets, weights, tests, games, reviews] = await Promise.all([
    fitnessWeek(db, settings),
    db<Session[]>`
      select id, day::text as day, weekday, kind, title, seconds, feel, note, done_at is not null as done
      from fit_sessions order by day desc, created_at desc limit 2000`,
    db<DoneSet[]>`
      select e.session_id, s.day::text as day, e.exercise, e.muscle, e.sets, e.reps, e.unit, e.weight_kg::float8 as weight_kg
      from fit_sets e join fit_sessions s on s.id = e.session_id
      order by s.day desc, e.created_at limit 10000`,
    db<Weight[]>`select day::text as day, kg::float8 as kg from fit_weights order by day`,
    db<Test[]>`select id, day::text as day, kind, value::float8 as value from fit_tests order by day, created_at`,
    db<Game[]>`
      select id, day::text as day, won, points, rebounds, assists, steals, blocks, feel, note
      from fit_games order by day desc, created_at desc`,
    db<{ review: Review; at: Date }[]>`select review, created_at as at from fit_reviews order by created_at desc limit 1`,
  ]);
  return {
    today: dayKey(new Date()),
    settings,
    week,
    sessions: [...sessions],
    sets: [...sets],
    weights: [...weights],
    tests: [...tests],
    games: [...games],
    review: reviews[0] ? { ...reviews[0].review, day: dayKey(reviews[0].at) } : null,
  };
}
