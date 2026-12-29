import { describe, expect, it } from "vitest";
import {
  cleanLines,
  cleanProfile,
  cleanTexts,
  emptyText,
  formatMoney,
  formatQty,
  linesFromTasks,
  totals,
  unprintable,
  untranslated,
  type Quote,
} from "@/lib/quote";
import { quotePdf, wrap } from "@/lib/quote-pdf";
import { asDay, clock, deskSeconds, dueLabel, firstDeadline, hours, parseClock, parseMinutes, parseRepo, parseTask, streakBefore } from "@/lib/work";
import { applyTranslation, MAX_TASKS, parseQuote, parseTasks, textsToTranslate } from "@/lib/work-ai";

describe("project deadline", () => {
  it("compares open work with the project date and ignores completed items", () => {
    const project = { due_on: "2026-01-05", status: "active" } as const;
    const items = [
      { title: "Done", done: true, due_on: "2026-01-01" },
      { title: "Later", done: false, due_on: "2026-01-10" },
      { title: "First", done: false, due_on: "2026-01-03" },
    ];
    expect(firstDeadline(project, items)).toEqual({ day: "2026-01-03", title: "First" });
    expect(firstDeadline(project, items.slice(0, 2))?.title).toBe("Project");
    expect(firstDeadline({ ...project, status: "done" }, items.slice(0, 1))).toBeNull();
    expect(firstDeadline({ ...project, due_on: null }, [])).toBeNull();
  });
});

describe("time", () => {
  it("is written and read the same way", () => {
    expect([clock(5048), clock(59), clock(-3)]).toEqual(["1:24:08", "0:00:59", "0:00:00"]);
    expect([hours(0), hours(30), hours(3600), hours(5048)]).toEqual(["0m", "<1m", "1h", "1h 24m"]);
    for (const [text, minutes] of [["2h", 120], ["1h30", 90], ["1h 24m", 84], ["1.5h", 90], ["1,5 h", 90], ["45m", 45], ["45", 45]] as const) {
      expect(parseMinutes(text), text).toBe(minutes);
    }
    for (const text of ["", "h", "0", "soon", "-2h", "1h30x"]) expect(parseMinutes(text), text).toBeNull();
  });

  it("of day is read however it is typed", () => {
    for (const text of ["9:30", "09:30", "930", "0930", "9h30", "9.30"]) expect(parseClock(text), text).toBe("09:30");
    expect([parseClock("9"), parseClock("17h"), parseClock("0:05")]).toEqual(["09:00", "17:00", "00:05"]);
    for (const text of ["", "24", "9:75", "soon", "9:3"]) expect(parseClock(text), text).toBeNull();
  });

  it("can follow a task title", () => {
    expect(parseTask("Fix invite emails ~2h")).toEqual({ title: "Fix invite emails", estimate: 120 });
    expect(parseTask("Move to ~/projects")).toEqual({ title: "Move to ~/projects", estimate: null });
  });

  it("knows real days and how far away they are", () => {
    expect([asDay("2026-02-28"), asDay("2026-02-30"), asDay("0002-01-01"), asDay(5)]).toEqual(["2026-02-28", null, null, null]);
    const today = "2026-12-24";
    expect(["2026-12-22", "2026-12-24", "2026-12-25", "2026-12-28", "2027-01-12"].map((d) => dueLabel(d, today))).toEqual([
      "2 days late",
      "Due today",
      "Due tomorrow",
      "Due in 4 days",
      "Due 12 Jan 2027",
    ]);
  });
});

describe("repositories", () => {
  it("are read from a name or an address", () => {
    for (const raw of ["owner/name", "https://github.com/owner/name", "https://github.com/owner/name.git", "git@github.com:owner/name.git", "https://github.com/owner/name/issues?q=1"]) {
      expect(parseRepo(raw), raw).toBe("owner/name");
    }
    for (const raw of ["owner", "a/b/c", "https://evil.test/owner/name", "owner/..", "own er/name"]) {
      expect(parseRepo(raw), raw).toBeNull();
    }
  });
});

const line = (more = {}) => ({ id: "a", qty: 1, unit: "hour", price: 10, fr: { title: "Page", detail: "" }, en: { title: "", detail: "" }, ...more });
const quote = (more: Partial<Quote> = {}): Quote => ({
  id: "x",
  number: "D-2026-001",
  project_id: null,
  status: "draft",
  lang: "fr",
  client_name: "Société Étoile",
  client_details: "Béjaïa",
  currency: "EUR",
  tax_rate: 0,
  deposit_percent: 30,
  issued_on: "2026-12-24",
  valid_until: "2027-01-23",
  texts: { fr: { ...emptyText(), title: "Site vitrine" }, en: emptyText() },
  lines: cleanLines([line()]),
  ...more,
});

describe("quotes", () => {
  it("add up in whole cents", () => {
    const lines = cleanLines([line({ qty: 3, price: 33.33 }), line({ id: "b", qty: 0.33, price: 45.5 })]);
    expect(totals({ lines, tax_rate: 19, deposit_percent: 30 })).toEqual({ net: 115.01, tax: 21.85, gross: 136.86, deposit: 41.06 });
  });

  it("follow each language's number and plural rules", () => {
    expect(formatMoney(1200, "EUR", "fr").replace(/\s/g, " ")).toBe("1 200 €");
    expect(formatMoney(1200.5, "EUR", "en")).toBe("€1,200.50");
    expect([1, 1.5, 2].map((qty) => formatQty({ qty, unit: "day" }, "fr"))).toEqual(["1 jour", "1,5 jour", "2 jours"]);
    expect([1, 1.5].map((qty) => formatQty({ qty, unit: "day" }, "en"))).toEqual(["1 day", "1.5 days"]);
  });

  it("drop anything malformed the browser sends", () => {
    const [l] = cleanLines([{ qty: -5, price: "9", unit: "week", fr: 3 }]);
    expect(l).toEqual({ id: "line-0", qty: 0, price: 0, unit: "hour", fr: { title: "", detail: "" }, en: { title: "", detail: "" } });
    expect(cleanLines("nope")).toEqual([]);
    expect(cleanProfile(undefined, { name: "Me", email: "me@x.test" })).toMatchObject({ name: "Me", details: "me@x.test", deposit_percent: 30, valid_days: 30 });
    expect(cleanProfile({ name: "Me", deposit_percent: 0 }, { name: "", email: "" }).deposit_percent).toBe(0);
  });

  it("turn a task's estimate into hours at the rate, and leave out what isn't known", () => {
    const [a, b] = linesFromTasks([{ id: "1", title: "Login", estimate_minutes: 90 }, { id: "2", title: "Deploy", estimate_minutes: null }], "en", 20);
    expect(a).toMatchObject({ qty: 1.5, price: 20, en: { title: "Login" }, fr: { title: "" } });
    expect(b.qty).toBe(0);
  });

  it("are translated completely or not at all", () => {
    const q = quote();
    expect(untranslated(q, "en")).toBe(2);
    expect(textsToTranslate(q, "fr")).toEqual({ title: "Site vitrine", "0.title": "Page" });
    const done = applyTranslation(q, "fr", "en", '```json\n{"title":"Showcase site","0.title":"Page"}\n```')!;
    expect(done.texts.en.title).toBe("Showcase site");
    expect(done.texts.fr.title).toBe("Site vitrine");
    expect(untranslated(done, "en")).toBe(0);
    expect(applyTranslation(q, "fr", "en", '{"title":"Showcase site"}')).toBeNull();
  });
});

describe("the PDF", () => {
  const profile = cleanProfile({ name: "Me", terms: {} }, { name: "Me", email: "" });

  it("is made in both languages, over several pages if needed", async () => {
    const { PDFDocument } = await import("pdf-lib");
    const lines = cleanLines(Array.from({ length: 45 }, (_, i) => line({ id: String(i), fr: { title: `Écran ${i} – « œuvre »`, detail: "Détail ".repeat(30) } })));
    for (const lang of ["fr", "en"] as const) {
      const pdf = await PDFDocument.load(await quotePdf(quote({ lines }), profile, lang));
      expect(pdf.getPageCount()).toBeGreaterThan(2);
      expect(pdf.getTitle()).toBe(lang === "fr" ? "Devis D-2026-001 - Site vitrine" : "Quote D-2026-001 - Site vitrine");
    }
  });

  it("survives text its fonts don't have, and says which", async () => {
    expect(unprintable("Café œuvre € “x” 12\u202f000")).toBe("");
    expect(unprintable("شركة 🙂 Ltd")).toContain("ش");
    await expect(quotePdf(quote({ client_name: "شركة", lines: [] }), profile, "fr")).resolves.toBeInstanceOf(Uint8Array);
  });

  it("breaks lines and cuts words that can't fit", () => {
    const font = { widthOfTextAtSize: (s: string) => s.length };
    expect(wrap("one two three", font, 1, 7)).toEqual(["one two", "three"]);
    expect(wrap("abcdefghij", font, 1, 4)).toEqual(["abcd", "efgh", "ij"]);
    expect(wrap("a\n\nb", font, 1, 4)).toEqual(["a", "", "b"]);
  });
});

describe("answers from the model", () => {
  it("are read leniently and checked", () => {
    expect(parseTasks('Sure:\n{"tasks":[{"title":" Add  login ","minutes":"90"},{"title":""},{"title":"Ship","minutes":-1}]}')).toEqual([
      { title: "Add login", minutes: 90 },
      { title: "Ship", minutes: null },
    ]);
    expect(parseTasks("I can't do that")).toBeNull();
    expect(parseTasks('{"tasks":[]}')).toEqual([]);
    const many = Array.from({ length: 15 }, (_, i) => ({ title: `Task ${i + 1}`, minutes: 30 }));
    expect(parseTasks(JSON.stringify({ tasks: many }))).toHaveLength(MAX_TASKS);
    expect(parseQuote('{"title":{"fr":"Site"},"lines":[]}')).toBeNull();
    const draft = parseQuote('{"title":{"fr":"Site","en":"Site"},"lines":[{"hours":8,"fr":{"title":"Accueil"},"en":{"title":"Home"}}]}')!;
    expect(draft.lines[0]).toEqual({ hours: 8, fr: { title: "Accueil", detail: "" }, en: { title: "Home", detail: "" } });
    expect(cleanTexts(draft.texts).fr.title).toBe("Site");
  });
});

describe("desk time", () => {
  const span = (start: number, seconds: number, pauses: [number, number][] = []) => ({
    start,
    seconds,
    pauses,
    end: start + seconds + pauses.reduce((n, [a, b]) => n + b - a, 0),
  });

  it("counts what two sessions share once", () => {
    expect(deskSeconds([span(0, 3600), span(1800, 3600)])).toBe(5400);
    expect(deskSeconds([span(0, 3600), span(7200, 600)])).toBe(4200);
  });

  it("leaves pauses out, unless another session fills them", () => {
    expect(deskSeconds([span(0, 200, [[100, 500]])])).toBe(200);
    expect(deskSeconds([span(0, 200, [[100, 500]]), span(100, 400)])).toBe(600);
    // A session paused before pauses were kept is not counted longer than it was.
    expect(deskSeconds([{ start: 0, end: 900, seconds: 300, pauses: [] }])).toBe(300);
  });

  it("counts the days in a row before today that reached the goal", () => {
    const days = new Map([["2026-12-26", 100], ["2026-12-27", 100], ["2026-12-28", 5]]);
    expect(streakBefore(days, "2026-12-28", 100)).toBe(2);
    expect(streakBefore(days, "2026-12-28", 0)).toBe(0);
  });
});
