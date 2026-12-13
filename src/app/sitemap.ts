import type { MetadataRoute } from "next";
import { projects } from "@/lib/portfolio";
import { projectSlug } from "@/lib/case-studies";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://oussamabenberkane.com";
  return [{ url: base, changeFrequency: "monthly", priority: 1 }, ...projects.map(p => ({ url: `${base}/projects/${projectSlug(p.title)}`, changeFrequency: "monthly" as const, priority: 0.7 }))];
}
