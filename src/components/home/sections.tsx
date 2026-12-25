// The home page's projects, and the sections of the other pages. Server components only.

import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import CareerMap from "@/components/home/career-map";
import ContactButton from "@/components/contact-button";
import LoopVideo from "@/components/loop-video";
import PassionsStage from "@/components/passions-stage";
import ServicesStage from "@/components/services-stage";
import SkillsTabs from "@/components/home/skills-tabs";
import { caseStudy } from "@/lib/case-studies";
import { formatMonth, monthIndex, pathFor, type Lang } from "@/lib/i18n";
import { headline, localize, skillLayers, type Profile } from "@/lib/portfolio";
import type { SiteContent, SiteProject } from "@/lib/site-content";
import type { Translation } from "@/lib/translations";

const idx = (i: number) => ({ "--i": i }) as CSSProperties;

// After the headline projects, the next six get a card and the rest a line each.
const CARDS = 6;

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
          <div className="project-scene" data-project={p.slug} key={p.slug} style={idx(i)}>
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
              <article key={p.slug} className="card" data-reveal style={idx(i % 2)}>
                <Link href={link(p)}>
                  <div className="preview">
                    <Media project={p} sizes="(max-width:700px) 95vw, 45vw" hover />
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

function Media({ project: p, sizes, hover }: { project: SiteProject; sizes: string; hover?: boolean }) {
  if (!p.poster) return null;
  if (p.video) {
    return <LoopVideo src={p.video} start={p.videoStart} poster={p.poster} label={p.title} hover={hover} />;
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
      <SkillsTabs label={t.skillsLabel} title={t.skillsTitle} text={t.skillsLede} names={t.skillsTabs}>
        <ServicesStage copy={t.services} talk={t.ui.talk} rtl={lang === "ar"} />
        <div>
          <p className="p2-skills-text">{t.skillsText}</p>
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
      </SkillsTabs>
    </section>
  );
}

type Dated = { start: string; end: string };

export function Journey({
  lang,
  t,
  projects,
  experience,
  education,
}: Props & Pick<SiteContent, "projects" | "experience" | "education">) {
  const month = (value: string) => monthIndex(value) ?? 0;
  const period = (x: Dated) => `${formatMonth(x.start, lang)} – ${formatMonth(x.end, lang)}`;
  const jobs = experience.map((x) => localize(x, lang)).sort((a, b) => month(b.start) - month(a.start));
  const degrees = education.map((x) => localize(x, lang)).sort((a, b) => month(b.start) - month(a.start));

  // Everything on the map is a percentage of the time from the first start to today.
  const all = [...jobs, ...degrees];
  const from = Math.min(...all.map((x) => month(x.start)));
  const span = Math.max(month("Present"), ...all.map((x) => month(x.end))) - from;
  const at = (value: number) => Math.round(((value - from) / span) * 1000) / 10;
  const place = (x: Dated) => ({ start: at(month(x.start)), end: at(month(x.end)) });
  const years = [];
  // The last few percent belong to the word "Present".
  for (let year = Math.floor(from / 12) + 1; at(year * 12) < 93; year++)
    years.push({ year, at: at(year * 12) });

  return (
    <section className="p2-journey band" id="journey">
      <div className="band-in">
        <CareerMap
          header={
            <header className="sec-head">
              <p className="caption">{t.journeyLabel}</p>
              <h1>{t.journeyTitle}</h1>
            </header>
          }
          jobs={jobs.map((job) => ({ company: job.company, period: period(job), ...place(job) }))}
          education={t.education}
          degrees={degrees.map((e) => ({
            degree: e.degree,
            institution: e.institution,
            period: period(e),
            ...place(e),
          }))}
          years={years}
          today={formatMonth("Present", lang)}
          closeLabel={t.ui.close}
          rtl={lang === "ar"}
        >
          {jobs.map((job) => {
            const made = job.projects.flatMap((slug) => projects.find((p) => p.slug === slug && p.poster) ?? []);
            return (
              <div className="xp-detail" key={job.company + job.start}>
                <div>
                  <p className="xp-role">{job.role}</p>
                  <p className="xp-meta">
                    <span className="xp-where">{period(job)}</span>
                    <span>{job.location}</span>
                    {job.href && (
                      <a href={job.href} target="_blank" rel="noreferrer">
                        <bdi>{job.href.replace(/^https?:\/\/(www\.)?|\/$/g, "")}</bdi> ↗
                      </a>
                    )}
                  </p>
                  <p className="xp-summary">{job.summary}</p>
                  <div className="xp-stack" dir="ltr">
                    {job.stack.map((tech) => (
                      <span key={tech}>{tech}</span>
                    ))}
                  </div>
                </div>
                {made.length > 0 && (
                  <div className="xp-made" data-many={made.length > 1 || undefined}>
                    {made.map((p) => (
                      <Link key={p.slug} href={pathFor(lang, `/projects/${p.slug}`)}>
                        <div className="xp-shot">
                          <Media project={p} sizes="(max-width:800px) 90vw, 40vw" hover={made.length > 1} />
                        </div>
                        <strong>{p.title}</strong>
                        <span>
                          {caseStudy(p.slug) ? t.viewCase : t.viewProject} <i aria-hidden="true">↗</i>
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
                {job.highlights.length > 0 && (
                  <ul className="xp-points">
                    {job.highlights.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </CareerMap>
      </div>
    </section>
  );
}

export function About({ lang, t }: Props) {
  return (
    <section className="p2-about band" id="about" aria-label={t.aboutTitle}>
      <header className="page-head" data-reveal>
        <div>
          <h1>{t.aboutTitle}</h1>
          <p>{t.aboutText}</p>
        </div>
      </header>
      <PassionsStage copy={t.passions} rtl={lang === "ar"} />
    </section>
  );
}

/** The top of the footer, which gives it its id and its sky. */
export function Contact({ lang, t, profile }: Props & { profile: Profile }) {
  return (
    <section className="p2-contact" aria-labelledby="contact-title">
      <div data-reveal>
        <h2 id="contact-title">{t.contactTitle}</h2>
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
          <bdi>{profile.email}</bdi>
        </a>
        <p>
          {profile.social.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer">
              <bdi>{s.label}</bdi>
            </a>
          ))}
        </p>
        <p>
          <span>{t.resume}</span>
          {(["en", "fr", "ar"] as const).map((l) => (
            <a key={l} href={`/cv${l}-software.pdf`} download aria-label={`${t.resume} (${l.toUpperCase()})`}>
              {l.toUpperCase()}
            </a>
          ))}
        </p>
      </div>
    </section>
  );
}
