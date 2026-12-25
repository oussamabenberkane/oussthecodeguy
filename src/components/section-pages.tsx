// The sections that have a page of their own, at /skills, /journey and /about.

import { About, Journey, Skills } from "@/components/home/sections";
import type { Lang } from "@/lib/i18n";
import { siteContent } from "@/lib/site-content";
import { translations } from "@/lib/translations";

export function SkillsPage({ lang }: { lang: Lang }) {
  return <Skills lang={lang} t={translations[lang]} />;
}

export async function JourneyPage({ lang }: { lang: Lang }) {
  return <Journey lang={lang} t={translations[lang]} {...await siteContent()} />;
}

export function AboutPage({ lang }: { lang: Lang }) {
  return <About lang={lang} t={translations[lang]} />;
}
