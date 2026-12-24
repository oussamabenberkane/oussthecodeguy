import Link from "next/link";
import LanguageSelect from "@/components/language-select";
import OptOut from "@/components/opt-out";
import SiteFooter from "@/components/site-footer";
import { pathFor, type Lang } from "@/lib/i18n";
import { privacyText } from "@/lib/privacy";
import { autoDeleteOn } from "@/lib/retention";
import { pageMetadata } from "@/lib/seo";
import { siteContent } from "@/lib/site-content";
import { translations } from "@/lib/translations";
import "@/app/portfolio2.css";
import "@/app/study.css";

export function privacyMetadata(lang: Lang) {
  const { title, description } = privacyText(lang, false);
  return pageMetadata(lang, "/privacy", { title: `${title} | Oussama Benberkane`, description });
}

export default async function PrivacyPage({ lang }: { lang: Lang }) {
  const [content, autoDelete] = await Promise.all([siteContent(), autoDeleteOn()]);
  const text = privacyText(lang, autoDelete);
  const t = translations[lang];
  return (
    <main className="study-page">
      <header className="study-nav">
        <Link className="mark" href={pathFor(lang)} aria-label={t.study.back} dir="ltr">
          Ouss<span className="study-dot">.</span>
        </Link>
        <Link href={pathFor(lang)}>
          <span className="study-arrow">←</span> {t.study.back}
        </Link>
        <LanguageSelect lang={lang} label={t.ui.language} path="/privacy" />
      </header>
      <article className="study-legal">
        <h1>{text.title}</h1>
        <p className="study-intro">{text.intro}</p>
        {text.sections.map((section) => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            <ul>
              {section.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        ))}
        <section>
          <h2>{text.optOut.title}</h2>
          <OptOut t={text.optOut} />
        </section>
        <p>
          {text.ask}{" "}
          <a href={`mailto:${content.profile.email}`}>
            <bdi>{content.profile.email}</bdi>
          </a>
        </p>
      </article>
      <SiteFooter className="study-footer" lang={lang} href={pathFor(lang)} label={`${t.study.top} ↑`} />
    </main>
  );
}
