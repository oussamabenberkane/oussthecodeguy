// The page of the vertical reel, in one language: the reel alone, in the hero's room.

import Image from "next/image";
import Link from "next/link";
import LanguageSelect from "@/components/language-select";
import ReelPlayer from "@/components/reel-player";
import SiteFooter from "@/components/site-footer";
import { SITE, pathFor, type Lang } from "@/lib/i18n";
import { REEL_DATE, REEL_SECONDS, reelPoster, reelPreview, reelText, reelVideo } from "@/lib/reel";
import { pageMetadata } from "@/lib/seo";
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

export default function ReelPage({ lang }: { lang: Lang }) {
  const { study, ui } = translations[lang];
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
      <section className="reel-scene">
        <h1>{t.title}</h1>
        <div className="reel-room" aria-hidden="true">
          <div>
            <Image src="/hero/room.webp" fill sizes="100vw" preload alt="" />
          </div>
        </div>
        <ReelPlayer lang={lang} />
      </section>
      <SiteFooter lang={lang} />
    </main>
  );
}
