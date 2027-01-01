// The whole site in one language, rendered on the server: the hero, the projects,
// skills, journey and about, then the contact footer. The navbar and chat are in
// the shell around them.

import type { CSSProperties } from "react";
import Portrait from "@/app/portrait";
import SiteFooter from "@/components/site-footer";
import type { Lang } from "@/lib/i18n";
import { localize } from "@/lib/portfolio";
import { siteContent } from "@/lib/site-content";
import { translations } from "@/lib/translations";
import { AskForm } from "./chat";
import HeroCards from "./hero-cards";
import ReelButton from "./reel-button";
import { About, Contact, Journey, Skills, Work } from "./sections";
import SiteShell from "./shell";
import "@/app/portfolio2.css";

const load = (i: number) => ({ "--i": i }) as CSSProperties;

export default async function HomePage({ lang }: { lang: Lang }) {
  const t = translations[lang];
  const content = await siteContent();
  return (
    <SiteShell lang={lang} ui={t.ui} nav={t.nav} home={t.home} privacy={t.privacy} email={content.profile.email}>
      <main id="main" className="melt">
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
                <ReelButton lang={lang} closeLabel={t.ui.close} />
                <a href={`/cv${lang}-software.pdf`} download>
                  {t.resume} ↗
                </a>
              </div>
            </div>
          </section>
        </div>
        <Work lang={lang} t={t} projects={content.projects} />
        <Skills lang={lang} t={t} />
        <Journey lang={lang} t={t} {...content} />
        <About lang={lang} t={t} />
      </main>
      <SiteFooter lang={lang}>
        <Contact lang={lang} t={t} profile={content.profile} />
      </SiteFooter>
    </SiteShell>
  );
}
