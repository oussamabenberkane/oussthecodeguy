// One project's page, in one language. Projects with a full write-up in
// case-studies.ts get the whole story; the rest get a short introduction.

import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import ChatDock from "@/components/chat-dock";
import ContactButton from "@/components/contact-button";
import LanguageSelect from "@/components/language-select";
import LoopVideo from "@/components/loop-video";
import SiteFooter from "@/components/site-footer";
import { SoundButton } from "@/components/sound";
import StudyTracker from "@/components/study-tracker";
import { caseStudy, projectSlug } from "@/lib/case-studies";
import { pathFor, type Lang } from "@/lib/i18n";
import { localize, projects as builtin } from "@/lib/portfolio";
import { pageMetadata } from "@/lib/seo";
import { siteContent } from "@/lib/site-content";
import { translations } from "@/lib/translations";
import "@/app/portfolio2.css";
import "@/app/study.css";

export const studyParams = () => builtin.map((p) => ({ slug: projectSlug(p.title) }));

async function load(lang: Lang, slug: string) {
  const content = await siteContent();
  const at = content.projects.findIndex((p) => p.slug === slug);
  if (at < 0) notFound();
  const study = caseStudy(slug);
  const project = localize(content.projects[at], lang);
  return {
    project,
    study: study && { ...study[lang], edges: study.edges },
    intro: study?.[lang].context ?? (project.intro || project.summary),
    next: content.projects[(at + 1) % content.projects.length],
    email: content.profile.email,
  };
}

export async function studyMetadata(lang: Lang, slug: string) {
  const { project, study, intro } = await load(lang, slug);
  const t = translations[lang].study;
  return pageMetadata(lang, `/projects/${slug}`, {
    title: `${project.title} — ${study ? t.pageTitle : t.projectTitle} | Oussama Benberkane`,
    description: study ? intro : project.summary,
    image: `/og/${slug}.jpg`,
    imageAlt: project.title,
  });
}

export default async function StudyPage({ lang, slug }: { lang: Lang; slug: string }) {
  const { project, study, intro, next, email } = await load(lang, slug);
  const { study: t, ui, tags, privacy } = translations[lang];
  const work = pathFor(lang) + "#work";

  return (
    <main className="study-page">
      <StudyTracker slug={slug} />
      <a className="study-skip" href="#story">
        {t.skip}
      </a>
      <header className="study-nav">
        <Link className="mark" href={pathFor(lang)} aria-label={t.back} dir="ltr">
          Ouss<span className="study-dot">.</span>
        </Link>
        <Link className="study-back" href={work}>
          <span className="study-arrow">←</span> <span>{t.all}</span>
        </Link>
        <SoundButton onLabel={ui.soundOn} offLabel={ui.soundOff} title={ui.sound} />
        <LanguageSelect lang={lang} label={ui.language} path={`/projects/${slug}`} />
        <ContactButton
          className="action"
          lang={lang}
          t={ui.contact}
          closeLabel={ui.close}
          privacy={privacy}
          email={email}
        >
          {t.collaborate}
        </ContactButton>
      </header>
      <section className="study-hero" id="story">
        {study && <p className="study-kicker">{study.eyebrow}</p>}
        <h1>{project.title}</h1>
        <p className="study-intro">{intro}</p>
        <div className="study-meta">
          <span>
            {project.year} / {project.tags.map((tag) => tags[tag] ?? tag).join(" · ")}
          </span>
          <span dir="ltr">{project.stack.join(" / ")}</span>
        </div>
      </section>
      {project.poster && (
        <figure className="study-media">
          {project.video ? (
            <LoopVideo
              src={project.video}
              start={project.videoStart}
              poster={project.poster}
              label={`${project.title} ${t.demo}`}
              sizes="90vw"
              eager
            />
          ) : (
            <Image
              className="project-picture"
              data-blend-backdrop={project.blendPicture || undefined}
              src={project.poster}
              alt={`${project.title} ${t.homepage}`}
              width={1440}
              height={900}
              sizes="90vw"
            />
          )}
        </figure>
      )}
      {study && (
        <>
          <section className="study-editorial">
            <div>
              <p className="study-kicker">01 / {t.question[0]}</p>
              <h2>{t.question[1]}</h2>
            </div>
            <p>{study.challenge}</p>
          </section>
          <section className="study-architecture">
            <div className="study-architecture-head">
              <p className="study-kicker">02 / {t.map[0]}</p>
              <h2>{t.map[1]}</h2>
              <p>{t.map[2]}</p>
            </div>
            <div className="study-nodes">
              {study.nodes.map((node, i) => (
                <details key={node} className="study-node">
                  <summary>
                    <span>0{i + 1}</span>
                    <strong>{node}</strong>
                    <span aria-hidden="true">＋</span>
                  </summary>
                  <p>{t.connected}</p>
                  <ul>
                    {study.edges
                      .filter(([a, b]) => a === i || b === i)
                      .map(([a, b], j) => (
                        <li key={j}>{study.nodes[a === i ? b : a]}</li>
                      ))}
                  </ul>
                </details>
              ))}
            </div>
          </section>
          <section className="study-editorial">
            <div>
              <p className="study-kicker">03 / {t.engineering[0]}</p>
              <h2>{t.engineering[1]}</h2>
            </div>
            <ol className="study-approach">
              {study.approach.map((point, i) => (
                <li key={i}>
                  <span>0{i + 1}</span>
                  {point}
                </li>
              ))}
            </ol>
          </section>
          <section className="study-editorial">
            <div>
              <p className="study-kicker">04 / {t.outcome[0]}</p>
              <h2>{t.outcome[1]}</h2>
            </div>
            <p>{study.result}</p>
          </section>
        </>
      )}
      <section className="study-ending">
        {study && (
          <>
            <p className="study-kicker">05 / {t.reflection}</p>
            <blockquote>{study.reflection}</blockquote>
          </>
        )}
        <div className="study-next">
          {project.href ? (
            <a href={project.href} target="_blank" rel="noopener noreferrer">
              {t.visit} ↗
            </a>
          ) : (
            <Link href={work}>{t.all}</Link>
          )}
          <Link href={pathFor(lang, `/projects/${next.slug}`)}>
            {t.next} · {next.title} <span className="study-arrow">→</span>
          </Link>
        </div>
      </section>
      <SiteFooter lang={lang} />
      <ChatDock lang={lang} ui={ui} privacy={privacy} email={email} project={{ slug, title: project.title }} />
    </main>
  );
}
