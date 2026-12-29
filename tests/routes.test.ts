import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as contact } from "@/app/api/contact/route";
import { POST as login } from "@/app/api/admin/login/route";
import { DELETE as deleteVisitor } from "@/app/api/admin/visitors/route";
import { POST as flag } from "@/app/api/admin/chat-flag/route";
import { DELETE as deleteNote, POST as saveNote } from "@/app/api/admin/chat-note/route";
import { POST as cms } from "@/app/api/admin/cms/route";
import { POST as importCms } from "@/app/api/admin/cms/import/route";
import { POST as track } from "@/app/api/track/route";
import { ADMIN_COOKIE, sessionToken } from "@/lib/admin-auth";
import { figures } from "@/lib/admin-data";
import { listEntries } from "@/lib/cms";
import { applyRetention, autoDeleteOn, dueForDeletion, setAutoDelete } from "@/lib/retention";
import { siteContent } from "@/lib/site-content";
import { db, hasDatabase, ids, newIp, request } from "./helpers";
import { jar, settle } from "./setup";

const beacon = (body: unknown, options?: Parameters<typeof request>[2]) => track(request("/api/track", body, options));
const start = (who: { vid: string; sid: string }, more = {}) => beacon({ kind: "start", path: "/", ...who, ...more });
const signIn = () => jar.set(ADMIN_COOKIE, sessionToken()!);
const DAY = 86_400_000;

describe.skipIf(!hasDatabase)("tracking", () => {
  it("keeps the source of a visit when the language changes", async () => {
    const who = ids();
    await start(who, { refCode: "acme", referrer: "https://mail.example/" });
    await start(who, { resumed: true, path: "/fr" });
    const [s] = await db()`select ref_code, referrer, landing_path from sessions where id = ${who.sid}`;
    expect(s).toMatchObject({ ref_code: "acme", referrer: "https://mail.example/", landing_path: "/" });
    const [v] = await db()`select visit_count from visitors where id = ${who.vid}`;
    expect(v.visit_count).toBe(1);
  });

  it("counts a new session as a return visit", async () => {
    const who = ids();
    await start(who);
    await start({ ...who, sid: ids().sid });
    const [v] = await db()`select visit_count from visitors where id = ${who.vid}`;
    expect(v.visit_count).toBe(2);
  });

  it("only ever extends the time on site", async () => {
    const who = ids();
    await start(who);
    for (const duration of [9000, 4000, -1, "x"]) await beacon({ kind: "end", ...who, duration });
    const [s] = await db()`select duration_ms::int as ms from sessions where id = ${who.sid}`;
    expect(s.ms).toBe(9000);
  });

  it("raises one alert a day when a visitor becomes hot", async () => {
    const who = ids();
    await start(who);
    await start({ ...who, sid: ids().sid });
    for (let i = 0; i < 2; i++) {
      await beacon({ kind: "event", ...who, type: "cv_download", payload: { lang: "en" } });
      await settle();
    }
    const alerts = await db()`select kind from alerts where visitor_id = ${who.vid}`;
    expect(alerts.map((a) => a.kind)).toEqual(["hot"]);
  });

  it("raises an alert for a watched company, but not for home customers of a watched provider", async () => {
    await db()`insert into watchlist (name, match) values ('Initech', 'initech'), ('Big Telecom', 'big telecom')`;
    const visit = async (ip: string, org: string, isp: string, type: string) => {
      const who = ids();
      const lookup = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(Response.json({ success: true, connection: { org, isp, type } }));
      await beacon({ kind: "start", path: "/", ...who }, { ip });
      await settle();
      expect(lookup).toHaveBeenCalledOnce();
      lookup.mockRestore();
      const alerts = await db()`select kind from alerts where visitor_id = ${who.vid}`;
      const [v] = await db()`select company from visitors where id = ${who.vid}`;
      return { alerts: alerts.map((x) => x.kind), company: v.company };
    };
    expect(await visit("203.0.113.1", "Initech LLC", "Initech LLC", "business")).toEqual({
      alerts: ["watchlist"],
      company: "Initech LLC",
    });
    expect(await visit("203.0.113.2", "Initech LLC", "Big Telecom", "isp")).toEqual({
      alerts: ["watchlist"],
      company: "Initech LLC",
    });
    expect(await visit("203.0.113.3", "Big Telecom", "Big Telecom", "isp")).toEqual({ alerts: [], company: null });
  });

  it("ignores the owner and malformed beacons", async () => {
    const who = ids();
    await beacon({ kind: "start", ...who }, { headers: { cookie: "ouss-owner=1" } });
    expect(await db()`select 1 from sessions where id = ${who.sid}`).toHaveLength(0);
    expect((await beacon({ kind: "start", vid: "nope", sid: "nope" })).status).toBe(400);
  });
});

describe.skipIf(!hasDatabase)("contact messages", () => {
  const send = (body: unknown, ip?: string) => contact(request("/api/contact", body, { ip }));

  it("are saved and raise an alert", async () => {
    const res = await send({ message: "Hello <b>there</b>", reply: "a@b.test", lang: "fr" });
    expect(res.status).toBe(200);
    await settle();
    const [m] = await db()`select id::text as id, message, reply_to, lang from contact_messages order by id desc limit 1`;
    expect(m).toMatchObject({ message: "Hello <b>there</b>", reply_to: "a@b.test", lang: "fr" });
    const [a] = await db()`select title from alerts where ref = ${`message:${m.id}`}`;
    expect(a.title).toBe("New message from a@b.test");
  });

  it("need some text and a plausible reply address", async () => {
    expect((await send({ message: "   " })).status).toBe(400);
    expect((await send({ message: "Hi", reply: "nope" })).status).toBe(400);
  });

  it("from a form bot are dropped without telling it", async () => {
    const [before] = await db()`select count(*)::int as n from contact_messages`;
    expect((await send({ message: "spam", website: "https://spam.test" })).status).toBe(200);
    expect((await db()`select count(*)::int as n from contact_messages`)[0].n).toBe(before.n);
  });

  it("are limited to five an hour from one address", async () => {
    const ip = newIp();
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await send({ message: `m${i}` }, ip)).status);
    expect(codes).toEqual([200, 200, 200, 200, 200, 429]);
  });
});

describe.skipIf(!hasDatabase)("admin sign-in", () => {
  const attempt = (pin: string, ip = newIp()) => login(request("/api/admin/login", { pin }, { ip })).then((r) => r.status);
  beforeEach(() => db()`delete from login_attempts`);

  it("accepts the right code and sets a session", async () => {
    expect(await attempt("24680")).toBe(204);
    expect(jar.get(ADMIN_COOKIE)).toBe(sessionToken());
  });

  it("rejects a wrong code", async () => {
    expect(await attempt("11111")).toBe(401);
    expect(jar.has(ADMIN_COOKIE)).toBe(false);
  });

  it("locks an address after ten tries, even with the right code", async () => {
    const ip = newIp();
    for (let i = 0; i < 10; i++) expect(await attempt("11111", ip)).toBe(401);
    expect(await attempt("24680", ip)).toBe(429);
    expect(await attempt("24680")).toBe(204);
  });

  it("locks everyone after a hundred tries in a day, whatever the address", async () => {
    await db()`insert into login_attempts (ip) select 'other-' || g from generate_series(1, 98) g`;
    // Sent together: only two may get through.
    const codes = await Promise.all(Array.from({ length: 6 }, () => attempt("11111")));
    expect(codes.filter((c) => c === 401)).toHaveLength(2);
    expect(codes.filter((c) => c === 429)).toHaveLength(4);
  });
});

describe.skipIf(!hasDatabase)("content editor", () => {
  const origin = { origin: "https://example.test" };
  const call = (body: unknown) => cms(request("/api/admin/cms", body, { headers: origin }));
  const entry = async (title: string) =>
    (await listEntries()).find((e) => (e.data as { title?: string }).title === title)!;

  it("needs a signed-in owner", async () => {
    expect((await call({ action: "publish" })).status).toBe(401);
  });

  it("publishes to the site, keeps a draft private, and restores the original", async () => {
    signIn();
    expect((await importCms(request("/api/admin/cms/import", {}, { headers: origin }))).status).toBe(200);
    const sila = await entry("Sila");
    expect(sila).toMatchObject({ live: false, used: true });
    const summary = async () => (await siteContent()).projects.find((p) => p.slug === "sila")!.summary;
    const original = await summary();

    const save = async (action: string, from: typeof sila, text: string) =>
      (await call({ action, kind: from.kind, id: from.id, updated_at: from.updated_at, data: { ...from.data, summary: text } })).json();
    const draft = await save("save", sila, "Draft text");
    expect(await summary()).toBe(original);
    const live = await save("publish", draft, "Published text");
    expect(await summary()).toBe("Published text");
    const next = await save("save", live, "Later draft");
    expect(next).toMatchObject({ live: true, status: "draft" });
    expect(await summary()).toBe("Published text");

    const stale = await call({ action: "publish", kind: live.kind, id: live.id, updated_at: sila.updated_at, data: live.data });
    expect(stale.status).toBe(409);
    const restored = await (await call({ action: "restore", id: next.id, updated_at: next.updated_at, data: next.data })).json();
    expect(restored).toMatchObject({ live: false, data: { summary: original } });
    expect(await summary()).toBe(original);
  });

  it("won't publish a link the site can't use", async () => {
    signIn();
    const wedey = await entry("Wedey");
    const res = await call({ action: "publish", kind: "project", id: wedey.id, updated_at: wedey.updated_at, data: { ...wedey.data, href: "wedey" } });
    expect(res.status).toBe(400);
  });
});

describe.skipIf(!hasDatabase)("stored data", () => {
  const old = async (days: number) => {
    const who = ids();
    await start(who);
    await db()`update sessions set started_at = now() - make_interval(days => ${days}) where id = ${who.sid}`;
    return who;
  };
  const ip = async (sid: string) => (await db()`select ip from sessions where id = ${sid}`)[0].ip;

  it("is only deleted automatically once that is switched on", async () => {
    const aged = await old(120);
    const recent = await old(5);
    expect(await autoDeleteOn()).toBe(false);
    await applyRetention();
    expect(await ip(aged.sid)).not.toBeNull();

    expect((await dueForDeletion()).visits).toBeGreaterThanOrEqual(1);
    await setAutoDelete(true);
    expect(await autoDeleteOn()).toBe(true);
    await applyRetention();
    expect(await ip(aged.sid)).toBeNull();
    expect(await ip(recent.sid)).not.toBeNull();
    expect((await dueForDeletion()).visits).toBe(0);
    await setAutoDelete(false);
  });

  it("about one visitor can be deleted without touching anyone else's", async () => {
    const [gone, kept] = [ids(), ids()];
    for (const who of [gone, kept]) {
      await start(who);
      await beacon({ kind: "event", ...who, type: "project_view", payload: { slug: "sila" } });
      await contact(request("/api/contact", { message: "Hi", ...who }));
    }
    const remove = () => deleteVisitor(request(`/api/admin/visitors?id=${gone.vid}`, undefined, { method: "DELETE" }));
    expect((await remove()).status).toBe(401);
    signIn();
    expect((await remove()).status).toBe(200);
    const left = async (vid: string) =>
      (await db()`select (select count(*) from sessions where visitor_id = ${vid})::int
        + (select count(*) from events where visitor_id = ${vid})::int
        + (select count(*) from contact_messages where visitor_id = ${vid})::int
        + (select count(*) from visitors where id = ${vid})::int as n`)[0].n;
    expect(await left(gone.vid)).toBe(0);
    expect(await left(kept.vid)).toBe(4);
  });

  it("is compared only when there is an earlier period to compare with", async () => {
    await db()`delete from sessions`;
    const who = ids();
    await start(who);
    expect((await figures(db(), 7)).before).toBeNull();
    for (const days of [10, 20]) {
      const past = { ...who, sid: ids().sid };
      await start(past);
      await db()`update sessions set started_at = ${new Date(Date.now() - days * DAY)} where id = ${past.sid}`;
    }
    const { now, before } = await figures(db(), 7);
    expect([now.visits, before?.visits]).toEqual([1, 1]);
  });
});

describe.skipIf(!hasDatabase)("what Ask Ouss learns from a flag", () => {
  const chat = async (question: string) => {
    const [row] = await db()`insert into chat_logs (question, reply, status) values (${question}, 'No.', 'ok') returning id::int as id`;
    return row.id as number;
  };
  const learned = async (chatId: number) =>
    (await db()`select id::int as id, note, words, kind from chat_notes where chat_id = ${chatId}`)[0];
  const save = (body: unknown) => flag(request("/api/admin/chat-flag", body));

  beforeEach(() => {
    signIn();
    vi.stubEnv("AI_GATEWAY_API_KEY", "gateway");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    return () => {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
    };
  });

  it("is prepared by the model, and stays as corrected by hand", async () => {
    const text = JSON.stringify({ note: "I have a parrot.", words: ["pets", "oiseau"], kind: "answer" });
    const model = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => Response.json({ output: [{ type: "message", content: [{ type: "output_text", text }] }] }));
    const chatId = await chat("any pets?");
    await save({ chatId, note: "parot" });
    const row = await learned(chatId);
    expect(row).toMatchObject({ note: "I have a parrot.", words: ["pets", "oiseau"], kind: "answer" });

    const edit = (body: object) => saveNote(request("/api/admin/chat-note", { id: row.id, ...body }));
    expect((await edit({ note: "Two parrots.", words: ["Pets"], kind: "answer" })).status).toBe(200);
    expect((await edit({ note: "Two parrots.", words: [], kind: "answer" })).status).toBe(400);
    expect((await edit({ note: "Two parrots.", words: ["pets"], kind: "other" })).status).toBe(400);
    await save({ chatId, note: "parot" });
    expect(model).toHaveBeenCalledOnce();
    expect(await learned(chatId)).toMatchObject({ note: "Two parrots.", words: ["pets"] });

    await save({ chatId, flagged: false });
    expect(await learned(chatId)).toBeUndefined();
  });

  it("works in my own words when no model answers, and outlives its chat", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response(null, { status: 503 }));
    const chatId = await chat("any pets?");
    await save({ chatId, note: "a parrot" });
    const row = await learned(chatId);
    expect(row).toMatchObject({ note: "a parrot", words: ["pets", "parrot"] });

    await db()`delete from chat_logs where id = ${chatId}`;
    const left = () => db()`select chat_id from chat_notes where id = ${row.id}`;
    expect(await left()).toEqual([{ chat_id: null }]);
    await deleteNote(request("/api/admin/chat-note", { id: row.id }, { method: "DELETE" }));
    expect(await left()).toHaveLength(0);
  });

  it("is only for me", async () => {
    jar.clear();
    expect((await save({ chatId: 1, note: "x" })).status).toBe(401);
    expect((await saveNote(request("/api/admin/chat-note", { id: 1 }))).status).toBe(401);
    expect((await deleteNote(request("/api/admin/chat-note", { id: 1 }, { method: "DELETE" }))).status).toBe(401);
  });
});
