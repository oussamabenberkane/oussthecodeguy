import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { caseStudies, projectSlug } from "@/lib/case-studies";
import { LANGS, formatMonth, pathFor } from "@/lib/i18n";
import { overlay, safeFile, safeLink } from "@/lib/overlay";
import { experience, headline, localize, projects } from "@/lib/portfolio";
import { builtinContent, builtinEntries, mergeContent, publishProblem } from "@/lib/site-content";
import { translations } from "@/lib/translations";

/** The structure of a value: its keys and list lengths, without the text. */
const shape = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(shape)
    : v && typeof v === "object"
      ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]))
      : typeof v;

describe("translations", () => {
  it("cover the same interface text in every language", () => {
    const text = ({ metrics, tags, ...rest }: (typeof translations)["en"]) => (void metrics, void tags, shape(rest));
    for (const lang of LANGS) expect(text(translations[lang])).toEqual(text(translations.en));
  });

  it("cover every job and project", () => {
    for (const job of experience) {
      for (const lang of ["fr", "ar"] as const) {
        expect(job.translations[lang].highlights, `${job.company} ${lang}`).toHaveLength(job.highlights.length);
        expect(localize(job, lang).summary).not.toBe(job.summary);
      }
    }
    for (const p of projects) {
      for (const lang of ["fr", "ar"] as const) {
        expect(localize(p, lang).summary, `${p.title} ${lang}`).not.toBe(p.summary);
        expect(!!p.translations[lang].intro, `${p.title} ${lang} intro`).toBe(!!p.intro);
      }
    }
  });

  it("give every case study the same structure in each language", () => {
    for (const study of caseStudies) {
      for (const lang of LANGS) expect(shape(study[lang])).toEqual(shape(study.en));
      for (const edge of study.edges) for (const i of edge) expect(study.en.nodes[i]).toBeDefined();
    }
  });

  it("format months in the page's language", () => {
    expect(formatMonth("Nov 2026", "en")).toBe("Nov 2026");
    expect(formatMonth("Sept 2023", "fr")).toBe("sept. 2023");
    expect(formatMonth("Present", "ar")).toBe("حتى الآن");
    expect(formatMonth("Summer 2020", "fr")).toBe("Summer 2020");
  });
});

describe("projects", () => {
  it("each have a page to describe them, a poster and a preview image", () => {
    for (const p of projects) {
      const slug = projectSlug(p.title);
      expect(!!p.intro || caseStudies.some((s) => s.slug === slug), slug).toBe(true);
      expect(existsSync(`public${p.poster}`), `${slug} poster`).toBe(true);
      expect(existsSync(`public/og/${slug}.jpg`), `${slug} preview`).toBe(true);
    }
    for (const slug of headline) expect(projects.some((p) => projectSlug(p.title) === slug)).toBe(true);
  });

  it("live at the same path in each language", () => {
    expect(pathFor("en", "/projects/sila")).toBe("/projects/sila");
    expect(pathFor("ar", "/projects/sila")).toBe("/ar/projects/sila");
    expect(pathFor("fr")).toBe("/fr");
  });
});

describe("published edits", () => {
  const key = "project:Wedey";
  const at = projects.findIndex((p) => p.title === "Wedey");
  const builtin = projects[at];
  const publish = (data: unknown) => mergeContent(new Map([[key, data]])).projects[at];

  it("leave everything as built in when there are none", () => {
    expect(builtinContent.projects.map((p) => p.title)).toEqual(projects.map((p) => p.title));
    expect(builtinContent.projects[at]).toMatchObject({ slug: "wedey", href: "https://wedey.ai" });
  });

  it("replace the fields they contain and keep the page's address", () => {
    const p = publish({ title: "Wedey 2", tags: ["AI"], translations: { fr: { summary: "Nouveau" } } });
    expect(p).toMatchObject({ title: "Wedey 2", slug: "wedey", tags: ["AI"], year: "2026" });
    expect(localize(p, "fr").summary).toBe("Nouveau");
    expect(localize(p, "ar").summary).toBe(builtin.translations.ar.summary);
  });

  it("can't break the page or inject a script link", () => {
    const p = publish({ title: "", tags: "oops", href: "javascript:alert(1)", poster: "https://evil.test/x.png" });
    expect(p).toMatchObject({ title: "Wedey", tags: builtin.tags, href: "https://wedey.ai", poster: builtin.poster });
  });

  it("can empty an optional field", () => {
    expect(publish({ href: "", video: "" })).toMatchObject({ href: "", video: "" });
  });

  it("drop the details of a file that was replaced", () => {
    // No built-in video needs a start time today, so give one to this project.
    const before = builtin.videoStart;
    builtin.videoStart = 5;
    try {
      expect(mergeContent(new Map()).projects[at].videoStart).toBe(5);
      expect(publish({ video: "/projects/new.mp4" }).videoStart).toBeUndefined();
    } finally {
      builtin.videoStart = before;
    }
  });

  it("are refused with a reason when they can't be shown", () => {
    const entry = builtinEntries.find((e) => e.source_key === key)!.data as Record<string, unknown>;
    expect(publishProblem("project", entry)).toBeNull();
    expect(publishProblem("project", { ...entry, title: " " })).toMatch(/title/);
    expect(publishProblem("project", { ...entry, href: "wedey.ai" })).toMatch(/https/);
    expect(publishProblem("project", { ...entry, poster: "//evil.test/x.png" })).toMatch(/image/);
  });

  it("every built-in entry can be published as it is", () => {
    for (const e of builtinEntries) expect(publishProblem(e.kind, e.data as Record<string, unknown>), e.source_key).toBeNull();
  });
});

describe("overlay", () => {
  it("lets lists grow, shrink and empty", () => {
    expect(overlay(["a"], ["x", "y", "", 3])).toEqual(["x", "y"]);
    expect(overlay(["a"], [])).toEqual([]);
    expect(overlay([{ label: "a", href: "b" }], [{ label: "x" }, { label: "y", href: "z" }])).toEqual([
      { label: "x", href: "b" },
      { label: "y", href: "z" },
    ]);
  });

  it("accepts only links and files the site can use", () => {
    expect(safeLink("https://a.test/x", "old")).toBe("https://a.test/x");
    expect(safeLink("data:text/html,x", "old")).toBe("old");
    expect(safeFile("/api/media/1", "old")).toBe("/api/media/1");
    expect(safeFile("projects/x.jpg", "old")).toBe("old");
  });
});
