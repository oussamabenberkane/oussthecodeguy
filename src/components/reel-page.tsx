// The page of the vertical reel, in one language.

import Link from "next/link";
import ContactButton from "@/components/contact-button";
import LanguageSelect from "@/components/language-select";
import ReelPlayer from "@/components/reel-player";
import SiteFooter from "@/components/site-footer";
import { SITE, pathFor, type Lang } from "@/lib/i18n";
import { REEL_DATE, REEL_SECONDS, reelPoster, reelPreview, reelText, reelVideo } from "@/lib/reel";
import { pageMetadata } from "@/lib/seo";
import { siteContent } from "@/lib/site-content";
import { translations } from "@/lib/translations";
import "@/app/portfolio2.css";
import "@/app/study.css";
import "@/app/reel.css";

export function reelMetadata(lang: Lang) {
  const { title, description, label } = reelText[lang];
  const page = pageMetadata(lang, "/reel", {
    title: `${title} | Oussama Benberkane`,
    description,
    image: reelPreview(lang),
    imageAlt: label,
  });
  return {
    ...page,
    // Next.js completes the address of a preview image, but not of a video.
    openGraph: { ...page.openGraph, videos: [{ url: SITE + reelVideo(lang), type: "video/mp4", width: 1080, height: 1920 }] },
  };
}

export default async function ReelPage({ lang }: { lang: Lang }) {
  const { profile } = await siteContent();
  const { study, ui, privacy } = translations[lang];
  const t = reelText[lang];
  const data = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: t.title,
    description: t.description,
    thumbnailUrl: SITE + reelPoster(lang),
    contentUrl: SITE + reelVideo(lang),
    uploadDate: REEL_DATE,
    duration: `PT${REEL_SECONDS}S`,
    inLanguage: lang,
  });
  return (
    <main className="study-page reel-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: data }} />
      <header className="study-nav">
        <Link className="mark" href={pathFor(lang)} aria-label={study.back} dir="ltr">
          Ouss<span className="study-dot">.</span>
        </Link>
        <Link className="study-back" href={pathFor(lang)}>
          <span className="study-arrow">←</span> <span>{study.back}</span>
        </Link>
        <LanguageSelect lang={lang} label={ui.language} path="/reel" />
      </header>
      <section className="reel-stage">
        <div className="reel-words">
          <h1>{t.title}</h1>
          <p>{t.intro}</p>
          <div className="reel-links">
            <ContactButton
              lang={lang}
              t={ui.contact}
              closeLabel={ui.close}
              privacy={privacy}
              email={profile.email}
              className="action"
            >
              {study.collaborate}
            </ContactButton>
            <Link href={`${pathFor(lang)}#work`}>{t.projects}</Link>
          </div>
        </div>
        <ReelPlayer src={reelVideo(lang)} poster={reelPoster(lang)} t={t} />
      </section>
      <SiteFooter lang={lang} />
    </main>
  );
}
