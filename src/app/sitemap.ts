import type { MetadataRoute } from "next";
import { projects } from "@/lib/portfolio";
import { projectSlug } from "@/lib/case-studies";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://oussamabenberkane.com";
  const languages = { en: base, fr: `${base}/fr`, ar: `${base}/ar`, "x-default": base };
  return [...[base, `${base}/fr`, `${base}/ar`].map(url=>({url, changeFrequency: "monthly" as const, priority: 1, alternates: { languages }})),  ...projects.map(p => ({ url: `${base}/projects/${projectSlug(p.title)}`, changeFrequency: "monthly" as const, priority: 0.7 }))];
}
