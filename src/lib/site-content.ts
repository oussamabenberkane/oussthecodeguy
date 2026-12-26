import "server-only";

// What the public site shows: the built-in content in portfolio.ts, with
// anything published in /admin/content laid over it.

import { cache } from "react";
import { caseStudy, projectSlug } from "./case-studies";
import { database } from "./database";
import { monthIndex } from "./i18n";
import { overlay, safeFile, safeLink } from "./overlay";
import {
  education,
  experience,
  headline,
  profile,
  projects,
  type Education,
  type Experience,
  type Profile,
  type Project,
} from "./portfolio";

/** The slug comes from the built-in title, so renaming a project never moves its page. */
export type SiteProject = Project & { slug: string };

export interface SiteContent {
  profile: Profile;
  projects: SiteProject[];
  experience: Experience[];
  education: Education[];
}

const projectKey = (p: Project) => `project:${p.title}`;
const jobKey = (x: Experience) => `experience:${x.company}:${x.keyRole ?? x.role}`;
const degreeKey = (x: Education) => `education:${x.degree}`;
const withThesis = (x: Education) => ({ ...x, thesis: x.thesis ?? "" });

/** The career map can only place dates it can read, in the right order. */
function datesProblem(start: string, end: string): string | null {
  const from = monthIndex(start);
  const to = monthIndex(end);
  if (from === null || /^present$/i.test(start)) return "Write the start as a month and year, such as Nov 2026.";
  if (to === null) return "Write the end as a month and year, such as Nov 2026, or Present.";
  return to < from ? "The end is before the start." : null;
}

/** Edited dates when they can be shown, else the built-in ones. */
const safeDates = <T extends { start: string; end: string }>(next: T, base: T) =>
  datesProblem(next.start, next.end) ? { start: base.start, end: base.end } : { start: next.start, end: next.end };

/** The fields of a project the editor offers: only ones the site shows, including empty ones. */
function editable(p: Project) {
  const slug = projectSlug(p.title);
  return {
    title: p.title,
    summary: p.summary,
    ...(caseStudy(slug) ? {} : { intro: p.intro ?? "" }),
    year: p.year,
    tags: p.tags,
    stack: p.stack,
    ...(headline.includes(slug) ? { metric: p.metric ?? { label: "", value: "" } } : {}),
    href: p.href ?? "",
    poster: p.poster ?? "",
    video: p.video ?? "",
    translations: p.translations,
  };
}

/** Every editable entry, keyed the way cms_entries.source_key stores it. */
export const builtinEntries = [
  { kind: "page", source_key: "profile", slug: "home", sort_order: 0, data: profile },
  ...projects.map((p, i) => ({
    kind: "project",
    source_key: projectKey(p),
    slug: projectSlug(p.title),
    sort_order: i,
    data: editable(p),
  })),
  ...experience.map((x, i) => ({
    kind: "experience",
    source_key: jobKey(x),
    slug: `${x.company}-${x.role}`.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    sort_order: i,
    data: x,
  })),
  ...education.map((x, i) => ({
    kind: "education",
    source_key: degreeKey(x),
    slug: x.degree.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    sort_order: i,
    data: withThesis(x),
  })),
];

/** Why this edit can't be published, in words for the editor, or null when it's fine. */
export function publishProblem(kind: string, data: Record<string, unknown>): string | null {
  const value = (key: string) => (typeof data[key] === "string" ? (data[key] as string).trim() : "");
  const badLink = (v: string) => !!v && safeLink(v, undefined) !== v;
  const badFile = (v: string) => !!v && safeFile(v, undefined) !== v;
  const required = { project: ["title", "summary"], experience: ["company", "role"], education: ["degree", "institution"], page: ["name"] }[kind] ?? [];
  const missing = required.find((key) => !value(key));
  if (missing) return `Fill in the ${missing} first.`;
  if (kind === "project") {
    if (badLink(value("href"))) return "The link must start with https:// or http://.";
    if (badFile(value("poster"))) return "The image must be a file on this site, such as /projects/example.jpg.";
    if (badFile(value("video"))) return "The video must be a file on this site, such as /projects/example.mp4.";
  }
  if (kind === "experience" || kind === "education") {
    if (badLink(value("href"))) return "The link must start with https:// or http://.";
    return datesProblem(value("start"), value("end"));
  }
  if (kind === "page") {
    if (!/^\S+@\S+\.\S+$/.test(value("email"))) return "Enter a valid email address.";
    const social = Array.isArray(data.social) ? (data.social as { href?: string }[]) : [];
    if (social.some((s) => badLink(s?.href ?? ""))) return "Social links must start with https:// or http://.";
  }
  return null;
}

export function mergeContent(published: Map<string, unknown>): SiteContent {
  const site = overlay(profile, published.get("profile"));
  return {
    profile: {
      name: site.name || profile.name,
      email: /^\S+@\S+\.\S+$/.test(site.email) ? site.email : profile.email,
      social: site.social.filter((s) => s.label && /^https?:\/\//i.test(s.href)),
    },
    projects: projects.map((p) => {
      const next = overlay(editable(p), published.get(projectKey(p)));
      const poster = safeFile(next.poster, p.poster);
      const video = safeFile(next.video, p.video);
      return {
        ...p,
        ...next,
        slug: projectSlug(p.title),
        title: next.title || p.title,
        summary: next.summary || p.summary,
        href: safeLink(next.href, p.href),
        poster,
        video,
        // These two describe the built-in files, so they go when a file is replaced.
        videoStart: video === p.video ? p.videoStart : undefined,
        blendPicture: poster === p.poster ? p.blendPicture : undefined,
      };
    }),
    experience: experience.map((x) => {
      const next = overlay(x, published.get(jobKey(x)));
      return {
        ...next,
        ...safeDates(next, x),
        company: next.company || x.company,
        role: next.role || x.role,
        href: safeLink(next.href, x.href) ?? "",
        projects: next.projects.filter((slug) => projects.some((p) => projectSlug(p.title) === slug)),
      };
    }),
    education: education.map((x) => {
      const next = overlay(withThesis(x), published.get(degreeKey(x)));
      return {
        ...next,
        ...safeDates(next, x),
        degree: next.degree || x.degree,
        institution: next.institution || x.institution,
      };
    }),
  };
}

export const builtinContent = mergeContent(new Map());

/**
 * Pages are static and rebuilt when something is published. If the database
 * can't be reached during a build, the built-in content is used and the next
 * revalidation corrects it. At runtime the error is thrown instead, so Next
 * keeps serving the last good page rather than quietly undoing an edit.
 */
export const siteContent = cache(async (): Promise<SiteContent> => {
  const db = database();
  if (!db) return builtinContent;
  try {
    const rows = await db<{ source_key: string; published_data: unknown }[]>`
      select source_key, published_data from cms_entries
      where published_data is not null and source_key is not null and status <> 'archived'`;
    return mergeContent(new Map(rows.map((r) => [r.source_key, r.published_data])));
  } catch (err) {
    const missingTable = ["42P01", "42703"].includes((err as { code?: string }).code ?? "");
    const building = process.env.NEXT_PHASE === "phase-production-build";
    if (missingTable || building || process.env.NODE_ENV !== "production") {
      console.warn("[content] using built-in content:", err instanceof Error ? err.message : err);
      return builtinContent;
    }
    throw err;
  }
});
