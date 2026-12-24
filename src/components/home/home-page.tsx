// The home page, rendered on the server in one language. Interactive parts are
// small client components: the shell (navbar, chat), portrait, videos, contact.

import Image from "next/image";
import type { CSSProperties } from "react";
import Portrait from "@/app/portrait";
import SiteFooter from "@/components/site-footer";
import type { Lang } from "@/lib/i18n";
import { siteContent } from "@/lib/site-content";
import { translations } from "@/lib/translations";
import { AskForm } from "./chat";
import { About, Contact, Journey, Skills, Work } from "./sections";
import HomeShell from "./shell";
import "@/app/portfolio2.css";

const load = (i: number) => ({ "--i": i }) as CSSProperties;

export default async function HomePage({ lang }: { lang: Lang }) {
  const t = translations[lang];
  const content = await siteContent();
  return (
    <HomeShell lang={lang} ui={t.ui} nav={t.nav} home={t.home} privacy={t.privacy}>
      <main id="main">
        <div className="hero-scene" data-scene="hero" id="top">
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
              <div className="quick" data-load style={load(4)}>
                <a href="#work">{t.seeWork} ↓</a>
                <a href={`/cv${lang}-software.pdf`} download>
                  {t.resume} ↗
                </a>
              </div>
            </div>
          </section>
        </div>
        <Work lang={lang} t={t} projects={content.projects} />
        <Skills lang={lang} t={t} />
        <Journey lang={lang} t={t} experience={content.experience} />
        <About t={t} photo={<BasketballPhoto />} />
        <Contact lang={lang} t={t} profile={content.profile} />
      </main>
      <SiteFooter lang={lang} href="#top" label={`${t.home} ↑`} />
    </HomeShell>
  );
}

function BasketballPhoto() {
  return (
    <Image
      data-reveal
      style={load(1)}
      src="/ouss-basketball.png"
      alt="Oussama"
      width={1536}
      height={1024}
      sizes="(max-width:800px) 100vw, 40vw"
    />
  );
}
