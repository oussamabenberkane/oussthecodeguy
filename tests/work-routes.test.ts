import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { PATCH as fixEntry, POST as addEntry } from "@/app/api/admin/work/entries/route";
import { GET as exportCsv } from "@/app/api/admin/work/export/route";
import { POST as setGoal } from "@/app/api/admin/work/goal/route";
import { DELETE as dropProject, PATCH as editProject, POST as addProject } from "@/app/api/admin/work/projects/route";
import { GET as pdf } from "@/app/api/admin/work/quotes/[id]/pdf/route";
import { POST as addQuote, PUT as saveQuote } from "@/app/api/admin/work/quotes/route";
import { PATCH as editTask, POST as addTask } from "@/app/api/admin/work/tasks/route";
import { POST as timerRoute } from "@/app/api/admin/work/timer/route";
import { ADMIN_COOKIE, sessionToken } from "@/lib/admin-auth";
import { findQuote } from "@/lib/quote-data";
import { runReminders } from "@/lib/reminders";
import { addDays } from "@/lib/work";
import { activeTimers, dayGoal, deskPerDay, dueItems, findProject, projectSummaries, projectTasks, secondsPerDay, sessions, today, todayTasks } from "@/lib/work-data";
import { db, hasDatabase, request } from "./helpers";
import { jar } from "./setup";

const post = (route: (r: NextRequest) => Promise<Response>, body: unknown, method = "POST") =>
  route(request("/api/admin/work", body, { method }));
const get = (path: string) => new NextRequest(`https://example.test${path}`);
const id = async (res: Response) => ((await res.json()) as { id: string }).id;
const timer = (body: unknown) => post(timerRoute, body);
/** The timer started last. */
const activeTimer = async (database: Parameters<typeof activeTimers>[0]) => (await activeTimers(database)).at(-1) ?? null;

describe.skipIf(!hasDatabase)("projects workspace", () => {
  let project: string;
  beforeEach(async () => {
    jar.set(ADMIN_COOKIE, sessionToken()!);
    await db()`delete from work_quotes`;
    await db()`delete from work_projects`;
    await db()`delete from alerts where kind = 'work'`;
    project = await id(await post(addProject, { name: "Voteer", kind: "product" }));
  });
  const task = async (title: string, minutes?: number) => {
    await post(addTask, { project, tasks: [{ title, minutes }] });
    return (await projectTasks(db(), project)).find((t) => t.title === title)!.id;
  };
  /** Moves the running session's start back, as if that much time had passed. */
  const pass = (seconds: number) =>
    db()`update work_entries set started_at = started_at - make_interval(secs => ${seconds}),
         paused_at = paused_at - make_interval(secs => ${seconds}) where ended_at is null`;

  it("is closed to anyone who isn't signed in", async () => {
    jar.clear();
    for (const [route, body] of [[addProject, { name: "x" }], [timerRoute, { action: "start", project }], [addQuote, {}], [addTask, {}]] as const) {
      expect((await post(route, body)).status).toBe(401);
    }
    expect((await exportCsv(get("/x?from=2026-01-01&to=2026-01-02"))).status).toBe(401);
    expect((await pdf(get("/x"), { params: Promise.resolve({ id: project }) })).status).toBe(401);
  });

  it("the migration can be run again once there is data", async () => {
    await db()`insert into alerts (kind, ref, title) values ('work', 'test', 'x')`;
    for (const file of ["db/04.sql", "db/05.sql", "db/06.sql"]) await db().unsafe(readFileSync(file, "utf8"));
    expect(await findProject(db(), project)).toMatchObject({ name: "Voteer" });
  });

  it("saves details and refuses what isn't valid", async () => {
    const edit = (body: object) => post(editProject, { id: project, ...body }, "PATCH");
    const res = await edit({ repo: "https://github.com/me/voteer", weekly_minutes: 600, due_on: "2027-01-12", links: [{ label: "", href: "figma.com/x" }] });
    expect(res.status).toBe(200);
    expect(await findProject(db(), project)).toMatchObject({
      name: "Voteer", repo: "me/voteer", weekly_minutes: 600, due_on: "2027-01-12", links: [{ label: "figma.com", href: "https://figma.com/x" }],
    });
    for (const bad of [{ repo: "nope" }, { due_on: "2027-02-30" }, { kind: "toString" }, { name: " " }, { links: [{ href: "javascript:alert(1)" }] }]) {
      expect((await edit(bad)).status, JSON.stringify(bad)).toBe(400);
    }
  });

  it("adds a portfolio project once", async () => {
    const add = () => post(addProject, { slug: "wedey" });
    const [a, b] = [await add(), await add()];
    expect([a.status, b.status]).toEqual([200, 409]);
  });

  it("gives each project a readable address that a rename keeps", async () => {
    const slug = async (name: string) =>
      ((await (await post(addProject, { name })).json()) as { slug: string }).slug;
    expect(await slug("FlowZone")).toBe("flowzone");
    expect(await slug("Flow Zone!")).toBe("flow-zone");
    expect(await slug("flowzone")).toBe("flowzone-2");
    expect(await slug("Étude à l’été")).toBe("etude-a-l-ete");
    // Pages of their own, and a name with no Latin letters.
    expect(await slug("Time")).toBe("time-2");
    expect(await slug("مشروع")).toBe("project");
    const found = (await findProject(db(), "flowzone"))!;
    await post(editProject, { id: found.id, name: "Renamed" }, "PATCH");
    expect(await findProject(db(), "flowzone")).toMatchObject({ id: found.id, name: "Renamed" });
    expect(await findProject(db(), found.id)).toMatchObject({ slug: "flowzone" });
  });

  it("counts worked time without the pauses", async () => {
    const entry = await id(await timer({ action: "start", project }));
    await pass(600);
    await timer({ action: "pause", id: entry });
    await pass(300);
    // `pass` moved the pause as well, so put it back to 300 seconds ago.
    expect((await activeTimer(db()))!).toMatchObject({ paused: true, project: "Voteer" });
    const before = (await activeTimer(db()))!.seconds;
    await db()`update work_entries set paused_at = now() - interval '300 seconds', started_at = now() - interval '900 seconds' where id = ${entry}`;
    await timer({ action: "resume", id: entry });
    expect(before).toBeGreaterThanOrEqual(600);
    const running = (await activeTimer(db()))!;
    expect(running.paused).toBe(false);
    expect(running.seconds).toBeGreaterThanOrEqual(599);
    expect(running.seconds).toBeLessThan(605);
  });

  it("ends a paused session at the pause, and a focus round at its target", async () => {
    const a = await id(await timer({ action: "start", project }));
    await db()`update work_entries set started_at = now() - interval '2 hours', paused_at = now() - interval '1 hour' where id = ${a}`;
    await timer({ action: "finish", id: a });
    const b = await id(await timer({ action: "start", project, focus: 25 }));
    await db()`update work_entries set started_at = now() - interval '9 hours' where id = ${b}`;
    expect((await activeTimer(db()))!.seconds).toBe(1500);
    await timer({ action: "finish", id: b });
    const rows = await db()`select id, work_seconds(e) as seconds, extract(epoch from ended_at - started_at)::int as span from work_entries e`;
    expect(rows.find((r) => r.id === a)).toMatchObject({ seconds: 3600, span: 3600 });
    expect(rows.find((r) => r.id === b)).toMatchObject({ seconds: 1500, span: 1500 });
  });

  it("runs one timer per project, side by side, and late clicks don't touch a newer one", async () => {
    const other = await id(await post(addProject, { name: "Thesis", kind: "study" }));
    const first = await id(await timer({ action: "start", project }));
    await timer({ action: "start", project: other });
    expect((await activeTimers(db())).map((t) => t.project)).toEqual(["Voteer", "Thesis"]);
    // Starting a project again ends only its own session.
    await timer({ action: "start", project });
    expect((await activeTimers(db())).map((t) => t.project)).toEqual(["Thesis", "Voteer"]);
    await timer({ action: "finish", id: first });
    await timer({ action: "discard", id: first });
    const [{ n }] = await db()`select count(*)::int as n from work_entries`;
    expect(n).toBe(3);
    const both = await Promise.all([timer({ action: "start", project }), timer({ action: "start", project })]);
    expect(both.map((r) => r.status).every((s) => s === 200 || s === 409)).toBe(true);
    expect((await db()`select 1 from work_entries where ended_at is null`).length).toBe(2);
    await timer({ action: "stopAll" });
    expect(await activeTimers(db())).toEqual([]);
  });

  it("counts time worked on two projects at once a single time at the desk", async () => {
    const other = await id(await post(addProject, { name: "Thesis" }));
    const day = addDays(today(), -1);
    await post(addEntry, { project, day, from: "09:00", minutes: 60 });
    await post(addEntry, { project: other, day, from: "09:30", minutes: 60 });
    const range = { from: day, to: day };
    expect((await secondsPerDay(db(), range))[0].seconds).toBe(7200);
    expect((await deskPerDay(db(), range)).get(day)).toBe(5400);
  });

  it("keeps pauses, today's list and the daily goal", async () => {
    const entry = await id(await timer({ action: "start", project }));
    await timer({ action: "pause", id: entry });
    await timer({ action: "resume", id: entry });
    const [{ pauses }] = await db()`select pauses from work_entries where id = ${entry}`;
    expect(pauses).toHaveLength(1);

    await post(addTask, { project, tasks: [{ title: "Pinned" }], pinned: true });
    await task("Not pinned");
    expect((await todayTasks(db())).map((t) => t.title)).toEqual(["Pinned"]);
    const [pinned] = await todayTasks(db());
    await post(editTask, { id: pinned.id, pinned: false }, "PATCH");
    expect(await todayTasks(db())).toEqual([]);

    expect((await post(setGoal, { minutes: -1 })).status).toBe(400);
    expect((await post(setGoal, { minutes: 240 })).status).toBe(200);
    expect(await dayGoal(db())).toMatchObject({ goal: 14400, streak: 0 });
    await db()`delete from admin_settings where key = 'work_goal'`;
  });

  it("only puts the timer on this project's own tasks", async () => {
    const mine = await task("Mine");
    const other = await id(await post(addProject, { name: "Other" }));
    const entry = await id(await timer({ action: "start", project: other, task: mine }));
    expect((await activeTimer(db()))!.task).toBeNull();
    await timer({ action: "task", id: entry, task: mine });
    expect((await activeTimer(db()))!.task).toBeNull();
  });

  it("keeps tasks in order and can bring one forward", async () => {
    await post(addTask, { project, tasks: [{ title: "A" }, { title: "B", minutes: 90 }, { title: "C" }] });
    const titles = async () => (await projectTasks(db(), project)).map((t) => t.title);
    expect(await titles()).toEqual(["A", "B", "C"]);
    await post(editTask, { id: await task("C"), next: true }, "PATCH");
    expect((await titles())[0]).toBe("C");
    const [summary] = await projectSummaries(db());
    expect(summary.next).toBe("C");
    await post(editTask, { id: summary.next_id, done: true }, "PATCH");
    expect((await projectSummaries(db()))[0]).toMatchObject({ next: "A", done: 1 });
  });

  it("logs, corrects and exports sessions in the admin's timezone", async () => {
    const day = addDays(today(), -1);
    const add = (more = {}) => post(addEntry, { project, day, from: "09:30", minutes: 90, note: '=HYPERLINK("x"), "ok"', ...more });
    const entry = await id(await add());
    expect((await add({ from: "25:00" })).status).toBe(400);
    expect((await add({ day: addDays(today(), 1) })).status).toBe(400);
    const [s] = await sessions(db(), { from: day, to: day });
    expect(s).toMatchObject({ day, from: "09:30", to: "11:00", seconds: 5400, start_minute: 570, end_minute: 660 });
    await post(fixEntry, { id: entry, day, from: "10:00", minutes: 60 }, "PATCH");
    expect(await secondsPerDay(db(), { from: day, to: today() })).toEqual([{ day, seconds: 3600 }, { day: today(), seconds: 0 }]);
    const csv = await (await exportCsv(get(`/x?from=${day}&to=${day}`))).text();
    expect(csv).toContain(`${day},10:00,11:00,1.00,Voteer,,"'=HYPERLINK(""x""), ""ok"""`);
  });

  it("makes numbered quotes from tasks, saves them, and turns them into a project", async () => {
    await task("Login", 120);
    const make = (more = {}) => post(addQuote, { from: "tasks", project, client: "Acme", lang: "en", currency: "EUR", rate: 25, ...more });
    const first = await id(await make());
    await make();
    await post(addQuote, { from: "blank", client: "Acme", lang: "fr", currency: "DZD", rate: 0 });
    const numbers = (await db()`select number from work_quotes order by number`).map((r) => r.number);
    const year = today().slice(0, 4);
    expect(numbers).toEqual([1, 2, 3].map((n) => `D-${year}-00${n}`));
    const quote = (await findQuote(db(), first))!;
    expect(await findQuote(db(), `d-${year}-001`)).toMatchObject({ id: first });
    expect(quote).toMatchObject({ client_name: "Acme", currency: "EUR", texts: { en: { title: "Voteer" } } });
    expect(quote.lines[0]).toMatchObject({ qty: 2, price: 25, en: { title: "Login" } });

    expect((await post(saveQuote, { ...quote, status: "sent", tax_rate: 19 }, "PUT")).status).toBe(200);
    expect((await post(saveQuote, { ...quote, status: "paid" }, "PUT")).status).toBe(400);
    expect(await findQuote(db(), first)).toMatchObject({ status: "sent", tax_rate: 19 });

    const file = await pdf(get("/x?lang=fr&download=1"), { params: Promise.resolve({ id: first }) });
    expect(file.headers.get("content-disposition")).toBe(`attachment; filename="Devis-D-${year}-001.pdf"`);
    expect(Buffer.from(await file.arrayBuffer()).subarray(0, 5).toString()).toBe("%PDF-");

    // Deleting the project keeps the quote, which can then start a new one, once.
    await dropProject(new NextRequest(`https://example.test/x?id=${project}`, { method: "DELETE" }));
    const start = () => post(addQuote, { action: "project", id: first });
    const { project: made, slug } = (await (await start()).json()) as { project: string; slug: string };
    expect(await projectTasks(db(), made)).toMatchObject([{ title: "Login", estimate_minutes: 120 }]);
    expect(await findProject(db(), slug)).toMatchObject({ id: made });
    expect((await start()).status).toBe(409);
  });

  it("asks for a brief, and says so when there is no AI", async () => {
    const base = { from: "brief", client: "Acme", lang: "fr", currency: "EUR", rate: 1 };
    expect((await post(addQuote, base)).status).toBe(400);
    expect([502, 503]).toContain((await post(addQuote, { ...base, brief: "A site" })).status);
    expect((await db()`select 1 from work_quotes`).length).toBe(0);
  });

  it("reminds once about what is due and about a forgotten timer", async () => {
    const day = today();
    const due = await task("Send the report");
    await post(editTask, { id: due, due_on: day }, "PATCH");
    const entry = await id(await timer({ action: "start", project }));
    const morning = new Date(`${day}T12:00:00Z`);
    await runReminders(morning);
    await db()`update work_entries set started_at = now() - interval '5 hours' where id = ${entry}`;
    await runReminders(morning);
    await runReminders(morning);
    const alerts = await db()`select ref, title from alerts where kind = 'work' order by ref`;
    expect(alerts.map((a) => a.ref)).toEqual([`due:${day}`, `timer:${entry}`]);
    expect(alerts[0].title).toBe("Due today: Send the report");
  });

  it("says nothing early in the morning or about paused projects", async () => {
    await post(editProject, { id: project, due_on: today() }, "PATCH");
    await runReminders(new Date(`${today()}T03:00:00Z`));
    expect((await db()`select 1 from alerts where kind = 'work'`).length).toBe(0);
    await post(editProject, { id: project, status: "paused" }, "PATCH");
    expect(await dueItems(db(), today())).toEqual([]);
  });
});
