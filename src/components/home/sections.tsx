// Everything below the hero. Server components only.

import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import ContactButton from "@/components/contact-button";
import LoopVideo from "@/components/loop-video";
import ServicesStage from "@/components/services-stage";
import { caseStudy } from "@/lib/case-studies";
import { formatMonth, pathFor, type Lang } from "@/lib/i18n";
import { education, headline, localize, skillLayers, type Experience, type Profile } from "@/lib/portfolio";
import type { SiteProject } from "@/lib/site-content";
import type { Translation } from "@/lib/translations";

const idx = (i: number) => ({ "--i": i }) as CSSProperties;

// After the headline projects, the next four get a card and the rest a line each.
const CARDS = 4;

type Props = { lang: Lang; t: Translation };

export function Work({ lang, t, projects }: Props & { projects: SiteProject[] }) {
  const all = projects.map((p) => localize(p, lang));
  const main = headline.map((slug) => all.find((p) => p.slug === slug)!);
  const others = all.filter((p) => !headline.includes(p.slug));
  const link = (p: SiteProject) => pathFor(lang, `/projects/${p.slug}`);
  const read = (p: SiteProject) => (caseStudy(p.slug) ? t.viewCase : t.viewProject);

  return (
    <section id="work" aria-label={t.nav[0]}>
      <div className="pair">
        {main.map((p, i) => (
          <div className="project-scene" data-scene="project" key={p.slug} style={idx(i)}>
            <Link href={link(p)} className="main-card" style={idx(i)}>
              <div className="main-media">
                <Media project={p} sizes="(max-width:900px) 95vw, 60vw" />
              </div>
              <div className="main-copy">
                <p className="caption">
                  {t.mainLabel} / {p.year}
                </p>
                <h2>{p.title.replace(" Platform", "")}</h2>
                <p className="main-text">{p.summary}</p>
                {p.metric?.value && (
                  <p className="metric">
                    <b>{p.metric.value}</b> {t.metrics[p.metric.label] ?? p.metric.label}
                  </p>
                )}
                <ul className="chips">
                  {p.stack.slice(0, 4).map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
                <span className="cta">
                  {read(p)} <i aria-hidden="true">↗</i>
                </span>
              </div>
            </Link>
          </div>
        ))}
      </div>

      <div className="gallery band">
        <div className="band-in">
          <header className="sec-head" data-reveal>
            <p className="caption">{t.projectsLabel}</p>
            <h2>{t.projectsTitle}</h2>
          </header>
          <div className="projects">
            {others.slice(0, CARDS).map((p, i) => (
              <article key={p.slug} className="card" data-depth data-reveal style={idx(i % 2)}>
                <Link href={link(p)}>
                  <div className="preview">
                    <Media project={p} sizes="(max-width:700px) 95vw, 45vw" />
                    <span className="peek">
                      {read(p)} <i aria-hidden="true">↗</i>
                    </span>
                  </div>
                  <h3>{p.title}</h3>
                </Link>
                <p>{p.summary}</p>
                <p className="card-meta">
                  <span>
                    {p.year} · <bdi>{p.stack.slice(0, 3).join(" / ")}</bdi>
                  </span>
                  {p.href && (
                    <a href={p.href} target="_blank" rel="noreferrer">
                      {t.visit} ↗
                    </a>
                  )}
                </p>
              </article>
            ))}
          </div>
          <h3 className="also-title" data-reveal>
            {t.alsoBuilt}
          </h3>
          <ul className="also">
            {others.slice(CARDS).map((p) => (
              <li key={p.slug} data-reveal>
                <Link href={link(p)}>
                  <strong>{p.title}</strong>
                  <span>{p.summary}</span>
                  <small>{p.year}</small>
                  <i aria-hidden="true">↗</i>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Media({ project: p, sizes }: { project: SiteProject; sizes: string }) {
  if (!p.poster) return null;
  if (p.video) {
    return <LoopVideo src={p.video} start={p.videoStart} poster={p.poster} label={p.title} />;
  }
  return (
    <Image
      className="project-picture"
      data-blend-backdrop={p.blendPicture || undefined}
      src={p.poster}
      fill
      alt=""
      sizes={sizes}
    />
  );
}

export function Skills({ lang, t }: Props) {
  return (
    <section className="p2-skills" id="skills">
      <div className="p2-skills-intro">
        <header className="sec-head" data-reveal>
          <p className="caption">{t.skillsLabel}</p>
          <h2>{t.skillsTitle}</h2>
        </header>
        <ServicesStage copy={t.services} talk={t.ui.talk} rtl={lang === "ar"} />
      </div>
      <div className="skills-scene" data-scene="skills">
        <p className="p2-skills-text" data-reveal>
          {t.skillsText}
        </p>
        <div className="p2-layers">
          {t.systemNames.map((name, i) => (
            <article className="p2-layer" key={name} data-reveal style={idx(i)}>
              <h3>{name}</h3>
              <p>{t.systemInfo[i]}</p>
              <strong className="p2-lead" dir="ltr">
                {skillLayers[i].lead}
              </strong>
              <ul dir="ltr">
                {skillLayers[i].tools.map((tool) => (
                  <li key={tool}>{tool}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Journey({ lang, t, experience }: Props & { experience: Experience[] }) {
  const period = (start: string, end: string) =>
    `${formatMonth(start, lang)} — ${formatMonth(end, lang)}`;
  return (
    <section className="p2-journey band" data-drift id="journey">
      <div className="band-in">
        <header className="sec-head" data-reveal>
          <p className="caption">{t.journeyLabel}</p>
          <h2>{t.journeyTitle}</h2>
        </header>
        <ol className="p2-timeline">
          {experience
            .map((x) => localize(x, lang))
            .map((job, i) => (
              <li key={job.company + job.start} data-reveal style={idx(i % 4)}>
                <span className="p2-job-period">
                  {period(job.start, job.end)}
                  <small>{job.location}</small>
                </span>
                <div>
                  <h3>
                    <bdi>{job.company}</bdi>
                  </h3>
                  <p className="p2-job-role">{job.role}</p>
                  <p>{job.summary}</p>
                  {job.highlights.length > 0 && (
                    // The three latest jobs are open: that is what most people come to read.
                    <details className="p2-job-details" open={i < 3}>
                      <summary>{t.exploreRole}</summary>
                      <ul>
                        {job.highlights.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <div className="p2-layer-tags" dir="ltr">
                    {job.stack.map((tech) => (
                      <span key={tech}>{tech}</span>
                    ))}
                  </div>
                </div>
              </li>
            ))}
        </ol>
        <h3 className="p2-edu-heading">{t.education}</h3>
        <div className="p2-education">
          {education
            .map((e) => localize(e, lang))
            .map((e) => (
              <div key={e.degree} data-reveal>
                <span>{period(e.start, e.end)}</span>
                <strong>{e.degree}</strong>
                <span>{e.institution}</span>
              </div>
            ))}
        </div>
      </div>
    </section>
  );
}

export function About({ t, photo }: { t: Translation; photo: ReactNode }) {
  return (
    <section className="p2-about band" data-drift id="about">
      <div className="band-in p2-about-grid">
        <div data-reveal>
          <p className="caption">{t.aboutLabel}</p>
          <h2>{t.aboutTitle}</h2>
          <p>{t.aboutText}</p>
        </div>
        {photo}
      </div>
    </section>
  );
}

export function Contact({ lang, t, profile }: Props & { profile: Profile }) {
  return (
    <section className="p2-contact band" data-drift id="contact">
      <div className="band-in">
        <div data-reveal>
          <p className="caption">{t.contactLabel}</p>
          <h2>{t.contactTitle}</h2>
          <p>{t.contactText}</p>
          <ContactButton
            className="p2-contact-mail"
            lang={lang}
            t={t.ui.contact}
            closeLabel={t.ui.close}
            privacy={t.privacy}
            email={profile.email}
          >
            {t.ui.contact.open}
            <span aria-hidden="true">↗</span>
          </ContactButton>
        </div>
        <div className="p2-contact-links" data-reveal style={idx(1)}>
          <a href={`mailto:${profile.email}`}>
            {t.email} <bdi>{profile.email}</bdi>
          </a>
          {(["en", "fr", "ar"] as const).map((l) => (
            <a key={l} href={`/cv${l}-software.pdf`} download>
              {t.resume} / {l.toUpperCase()} ↓
            </a>
          ))}
          {profile.social.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer">
              {s.label} ↗
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
