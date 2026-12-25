// The home page, rendered on the server in one language: the hero and the
// projects. The navbar, chat and contact footer come from site-frame.tsx.

import type { CSSProperties } from "react";
import Portrait from "@/app/portrait";
import type { Lang } from "@/lib/i18n";
import { localize } from "@/lib/portfolio";
import { siteContent } from "@/lib/site-content";
import { translations } from "@/lib/translations";
import { AskForm } from "./chat";
import HeroCards from "./hero-cards";
import { Work } from "./sections";

const load = (i: number) => ({ "--i": i }) as CSSProperties;

export default async function HomePage({ lang }: { lang: Lang }) {
  const t = translations[lang];
  const content = await siteContent();
  return (
    <>
      <div className="hero-scene" id="top">
        <section className="hero">
          <Portrait lang={lang} />
          <div className="lead">
            <p className="caption" data-load style={load(0)}>
              {t.eyebrow}
            </p>
            <h1 data-load style={load(1)}>
              {t.firstName}
              <br />
              {t.lastName}
            </h1>
            <p className="summary" data-load style={load(2)}>
              {t.subtitle}
            </p>
            <AskForm ui={t.ui} style={load(3)} />
            <HeroCards
              lang={lang}
              nav={t.nav}
              projects={content.projects.length}
              job={content.experience[0] && localize(content.experience[0], lang)}
              style={load(4)}
            />
            <div className="quick" data-load style={load(5)}>
              <a href={`/cv${lang}-software.pdf`} download>
                {t.resume} ↗
              </a>
            </div>
          </div>
        </section>
      </div>
      <Work lang={lang} t={t} projects={content.projects} />
    </>
  );
}
