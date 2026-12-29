import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "@/components/markdown";
import { ageOn, buildSystemPrompt, yearsOfExperience } from "@/lib/chat-context";
import { chatMedia, dropCutMedia, mediaIn, needsRoom } from "@/lib/chat-media";
import { builtinContent } from "@/lib/site-content";

const media = chatMedia(builtinContent);
const html = (text: string, more: { partial?: boolean; lang?: "en" | "fr" | "ar" } = {}) =>
  renderToStaticMarkup(createElement(Markdown, { text, media, ...more }));
const count = (text: string, part: string) => text.split(part).length - 1;

describe("the pictures an answer may show", () => {
  it("are every project's, and the portrait, all named in the prompt", () => {
    const prompt = buildSystemPrompt(builtinContent);
    for (const key of ["portrait", ...builtinContent.projects.map((p) => p.slug)]) {
      expect(media[key]?.image, key).toMatch(/^\//);
      expect(prompt).toContain(key);
    }
  });

  it("are sent only when used, and only from the list", () => {
    const reply = "![a](wedey)\n![b](project:sila) ![c](https://evil.test/x.png) ![d](constructor)";
    expect(Object.keys(mediaIn(reply, media))).toEqual(["wedey", "sila"]);
  });

  it("are dropped when the answer was cut inside one", () => {
    for (const cut of ["![", "![Wed", "![Wedey]", "![Wedey](we"]) expect(dropCutMedia(`Text\n${cut}`)).toBe("Text");
    for (const whole of ["Great!", "Text\n![Wedey](wedey)"]) expect(dropCutMedia(whole)).toBe(whole);
  });
});

it("asks for a wider chat only for clips and tables", () => {
  expect(needsRoom("| a | b |\n|---|--:|\n| 1 | 2 |")).toBe(true);
  expect(needsRoom("![a](wedey)", mediaIn("![a](wedey)", media))).toBe(true);
  for (const plain of ["Write to me.", "One\n\n---\n\n- two\n- three | four"]) expect(needsRoom(plain, {})).toBe(false);
});

describe("what the assistant knows about me", () => {
  it("counts age from the birth date, turning on the birthday", () => {
    expect(ageOn("1990-05-25", "2026-05-24")).toBe(35);
    expect(ageOn("1990-05-25", "2026-05-25")).toBe(36);
    expect(ageOn("yesterday", "2026-05-25")).toBeNull();
  });

  it("counts experience from the first job", () => {
    expect(yearsOfExperience(builtinContent.experience, "2026-12-29")).toBe(4);
    expect(yearsOfExperience([], "2026-12-29")).toBeNull();
  });

  it("states the age without the birth date", () => {
    const prompt = buildSystemPrompt(builtinContent, "2026-12-29", { born: "1990-05-25" });
    expect(prompt).toContain('"age":36');
    expect(prompt).not.toContain("1990-05-25");
  });

  it("carries my corrections only when there are some", () => {
    expect(buildSystemPrompt(builtinContent)).not.toContain("MY CORRECTIONS:");
    const corrections = [{ question: "favourite sport?", note: "Basketball." }];
    expect(buildSystemPrompt(builtinContent, "2026-12-29", { corrections })).toContain(JSON.stringify(corrections));
  });
});

describe("a rendered answer", () => {
  it("shows a clip as a card linking to its page in the reader's language", () => {
    const out = html("Here it is.\n\n![Hiring](wedey)\n\nMore.", { lang: "fr" });
    expect(out).toContain('href="/fr/projects/wedey"');
    expect(out).toContain('aria-label="Hiring"');
    expect(out).not.toContain("data-many");
    expect(out).toContain("<p>More.</p>");
  });

  it("puts neighbouring clips in one grid, each once", () => {
    const out = html("![a](wedey)\n\n![b](sila)\n![a](wedey)");
    expect(count(out, "md-media")).toBe(1);
    expect(count(out, "md-shot")).toBe(2);
    expect(out).toContain("data-many");
  });

  it("keeps the words that follow a clip on its line", () => {
    expect(html("![a](wedey) — Hiring, *faster*")).toContain("<p>Hiring, <em>faster</em></p>");
  });

  it("never loads a file from another site", () => {
    const out = html("Hi ![x](https://evil.test/x.png)\n\n![y](https://evil.test/y.png)\n\n| a |\n|---|\n| ![z](//evil.test/z) |");
    expect(out).not.toContain("evil");
    expect(out).not.toContain("<img");
  });

  it("shows no raw symbols or jumping grid while it is being typed", () => {
    const text = "Two:\n\n![First one](wedey)\n![Second one](sila)\n\nDone.";
    for (let end = 0; end <= text.length; end++) {
      const out = html(text.slice(0, end), { partial: true });
      expect(out).not.toMatch(/!\[|\]\(/);
      if (out.includes("md-media")) expect(count(out, "md-shot")).toBe(2);
    }
    expect(html(text)).toContain("<p>Done.</p>");
  });

  it("aligns tables by the reading direction", () => {
    const out = html("| Project | Year |\n|---|--:|\n| **Sila** | 2026 |");
    expect(out).toContain("text-align:start");
    expect(out).toContain("text-align:end");
    expect(out).toContain("<strong>Sila</strong>");
  });
});
