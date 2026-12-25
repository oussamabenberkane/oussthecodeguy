import type { MetadataRoute } from "next";
import { projectSlug } from "@/lib/case-studies";
import { LANGS, SITE, alternates, pathFor } from "@/lib/i18n";
import { projects } from "@/lib/portfolio";

export default function sitemap(): MetadataRoute.Sitemap {
  const absolute = (path: string) => SITE + (path === "/" ? "" : path);
  const entries = (path: string, priority: number) => {
    const languages = Object.fromEntries(
      Object.entries(alternates(path)).map(([lang, href]) => [lang, absolute(href)]),
    );
    return LANGS.map((lang) => ({
      url: absolute(pathFor(lang, path)),
      changeFrequency: "monthly" as const,
      priority,
      alternates: { languages },
    }));
  };
  return [
    ...entries("/", 1),
    ...["/skills", "/journey", "/about"].flatMap((path) => entries(path, 0.8)),
    ...projects.flatMap((p) => entries(`/projects/${projectSlug(p.title)}`, 0.7)),
    ...entries("/privacy", 0.2),
  ];
}
