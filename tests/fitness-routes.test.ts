import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PUT as body } from "@/app/api/admin/fitness/body/route";
import { POST as coach } from "@/app/api/admin/fitness/coach/route";
import { DELETE as dropGame, POST as saveGame } from "@/app/api/admin/fitness/games/route";
import { PUT as plan } from "@/app/api/admin/fitness/plan/route";
import { DELETE as dropSession, POST as session } from "@/app/api/admin/fitness/sessions/route";
import { DELETE as dropTest, POST as addTest } from "@/app/api/admin/fitness/tests/route";
import { ADMIN_COOKIE, sessionToken } from "@/lib/admin-auth";
import { defaultWeek } from "@/lib/fitness";
import { loadFitness } from "@/lib/fitness-data";
import { addDays } from "@/lib/work";
import { today } from "@/lib/work-data";
import { db, hasDatabase, request } from "./helpers";
import { jar } from "./setup";

type Route = (r: NextRequest) => Promise<Response>;
const call = (route: Route, data: unknown, method = "POST") => route(request("/api/admin/fitness", data, { method }));
const drop = (route: Route, id: string) => route(new NextRequest(`https://example.test/x?id=${id}`, { method: "DELETE" }));
const read = () => loadFitness(db());
const squat = { name: "Back squat", sets: 4, reps: 5, unit: "reps", muscle: "quads", weight: true, heavy: true };

describe.skipIf(!hasDatabase)("fitness", () => {
  beforeEach(async () => {
    jar.set(ADMIN_COOKIE, sessionToken()!);
    for (const t of ["fit_settings", "fit_plan", "fit_sessions", "fit_weights", "fit_tests", "fit_games", "fit_reviews"]) await db().unsafe(`delete from ${t}`);
  });
  const tick = (over: object = {}, item: object = {}) =>
    call(session, { action: "tick", day: today(), weekday: 0, on: true, ...over, item: { ...squat, kg: 100, ...item } });

  it("is closed to anyone who isn't signed in", async () => {
    jar.clear();
    for (const route of [session, coach, saveGame, addTest]) expect((await call(route, {})).status).toBe(401);
    for (const route of [body, plan]) expect((await call(route, {}, "PUT")).status).toBe(401);
    for (const route of [dropSession, dropGame, dropTest]) expect((await drop(route, "x")).status).toBe(401);
  });

  it("the migration can be run again once there is data", async () => {
    await tick();
    await db().unsafe(readFileSync("db/07.sql", "utf8"));
    expect((await read()).sets).toHaveLength(1);
  });

  it("starts from the built-in week and keeps an edited one", async () => {
    expect((await read()).week).toEqual(defaultWeek("jump"));
    const days = defaultWeek("balanced");
    days[0].title = "Leg day";
    expect((await call(plan, { days, goal: "balanced" }, "PUT")).status).toBe(200);
    expect(await read()).toMatchObject({ week: days, settings: { goal: "balanced", target_cm: 305 } });
    for (const bad of [{ days: days.slice(1) }, { days, goal: "toString" }, {}]) expect((await call(plan, bad, "PUT")).status).toBe(400);
    expect((await read()).week).toEqual(days);
  });

  it("ticks an exercise once, changes it, and takes it back", async () => {
    await tick();
    await tick({}, { kg: 102.5, reps: 4 });
    let data = await read();
    expect(data.sessions).toMatchObject([{ day: today(), weekday: 0, title: "Strong legs", done: false }]);
    expect(data.sets).toMatchObject([{ exercise: "Back squat", reps: 4, weight_kg: 102.5 }]);
    await tick({ on: false });
    data = await read();
    expect([data.sessions, data.sets]).toEqual([[], []]);
  });

  it("calls a record only when an earlier day is beaten", async () => {
    const record = async (day: number, kg: number) => ((await (await tick({ day: addDays(today(), day) }, { kg })).json()) as { record: boolean }).record;
    expect(await record(-7, 100)).toBe(false);
    expect(await record(0, 100)).toBe(false);
    expect(await record(0, 105)).toBe(true);
  });

  it("refuses days and figures that make no sense", async () => {
    for (const over of [{ day: addDays(today(), 1) }, { day: addDays(today(), -15) }, { day: "x" }, { weekday: 7 }, { weekday: "0" }]) {
      expect((await tick(over)).status, JSON.stringify(over)).toBe(400);
    }
    for (const item of [{ sets: 0 }, { reps: 1.5 }, { kg: -5 }, { kg: "abc" }, { name: " " }]) {
      expect((await tick({}, item)).status, JSON.stringify(item)).toBe(400);
    }
    expect((await read()).sets).toEqual([]);
  });

  it("finishes a session, and a finished one stays when its last exercise goes", async () => {
    expect((await call(session, { action: "finish", day: today(), weekday: 0, feel: 6 })).status).toBe(400);
    await tick();
    await call(session, { action: "finish", day: today(), weekday: 0, feel: 4, note: " Good. " });
    await tick({ on: false });
    const { sessions } = await read();
    expect(sessions).toMatchObject([{ feel: 4, note: "Good.", done: true }]);
    expect((await drop(dropSession, sessions[0].id)).status).toBe(200);
    expect((await drop(dropSession, sessions[0].id)).status).toBe(404);
  });

  it("saves drills on their own, or in the day they belong to", async () => {
    await call(session, { action: "drills", drills: ["pound", "slides", "nope"], seconds: 240 });
    await call(session, { action: "drills", drills: ["pound"], seconds: 120, weekday: 1 });
    const data = await read();
    expect(data.sessions).toHaveLength(2);
    expect(data.sessions.find((s) => s.weekday === null)).toMatchObject({ kind: "court", title: "Handles and Defence", seconds: 240, done: true });
    expect(data.sessions.find((s) => s.weekday === 1)).toMatchObject({ seconds: 120, done: false });
    expect(data.sets).toHaveLength(3);
    expect((await call(session, { action: "drills", drills: ["nope"], seconds: 9 })).status).toBe(400);
  });

  it("keeps one body weight a day, and the reach for the rim", async () => {
    for (const kg of ["80", 79.5]) await call(body, { day: today(), kg }, "PUT");
    await call(body, { reach_cm: 238, target_cm: 305 }, "PUT");
    expect(await read()).toMatchObject({ weights: [{ day: today(), kg: 79.5 }], settings: { reach_cm: 238, goal: "jump" } });
    for (const bad of [{ day: today(), kg: 10 }, { day: addDays(today(), 1), kg: 80 }, { reach_cm: 20, target_cm: 305 }, {}]) {
      expect((await call(body, bad, "PUT")).status, JSON.stringify(bad)).toBe(400);
    }
    await call(body, { day: today(), kg: null }, "PUT");
    expect((await read()).weights).toEqual([]);
  });

  it("notices a best result, whichever way the test counts", async () => {
    const best = async (kind: string, value: number) => ((await (await call(addTest, { kind, value, day: today() })).json()) as { best: boolean }).best;
    expect([await best("vertical", 60), await best("vertical", 62), await best("vertical", 61)]).toEqual([false, true, false]);
    expect([await best("sprint", 3.3), await best("sprint", 3.2)]).toEqual([false, true]);
    expect((await call(addTest, { kind: "sprint", value: 60, day: today() })).status).toBe(400);
    expect((await drop(dropTest, (await read()).tests[0].id)).status).toBe(200);
  });

  it("adds, corrects and deletes a game", async () => {
    const { id } = (await (await call(saveGame, { day: today(), won: true, points: 18, feel: 4 })).json()) as { id: string };
    await call(saveGame, { id, day: today(), won: false, points: 17, assists: 5 });
    expect((await read()).games).toMatchObject([{ id, won: false, points: 17, assists: 5, rebounds: 0, feel: null }]);
    expect((await call(saveGame, { day: today(), points: -1 })).status).toBe(400);
    expect((await drop(dropGame, id)).status).toBe(200);
    expect((await read()).games).toEqual([]);
  });

  it("keeps the coach's review without touching the programme", async () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", "test");
    const days = defaultWeek("lean");
    const text = JSON.stringify({ review: "Solid.", focus: ["Rest"], reason: "Less load.", days });
    const reply = (t: string) => vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ output: [{ type: "message", content: [{ type: "output_text", text: t }] }] }));
    reply(text);
    expect((await call(coach, {})).status).toBe(200);
    expect(await read()).toMatchObject({ week: defaultWeek("jump"), review: { review: "Solid.", days, day: today() } });
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    reply("no");
    expect((await call(coach, {})).status).toBe(502);
    vi.unstubAllEnvs();
  });
});
