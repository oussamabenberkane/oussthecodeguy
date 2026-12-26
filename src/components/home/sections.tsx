// The home page's sections. Server components only.

import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import ContactButton from "@/components/contact-button";
import LoopVideo from "@/components/loop-video";
import PassionsStage from "@/components/passions-stage";
import ServicesStage from "@/components/services-stage";
import SkillsTabs from "@/components/home/skills-tabs";
import Strata from "@/components/home/strata";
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
        {main.map((p) => (
          <Link href={link(p)} className="main-card" key={p.slug}>
            <div className="main-media">
              <Media project={p} sizes="(max-width:800px) 95vw, 45vw" />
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

// The rock of each layer, from the soil down. They take turns by position, and the
// degrees' own two are the darkest, on their way to the oxblood of About. All are
// dark enough for light text: strata-scene.ts never lights them past that.
const ROCKS = ["#46521f", "#585430", "#6a4f2c", "#3a4a35", "#565247", "#5e3a26", "#3c4340"];
const BEDROCK = ["#4a2f2b", "#3a1f24"];
const MAIN = 3; // the newest jobs have the larger names
const THESIS = "surgical-approach-ai"; // the project a degree with a thesis opens on

export function Journey({
  lang,
  t,
  projects,
  experience,
  education,
}: Props & Pick<SiteContent, "projects" | "experience" | "education">) {
  const month = (value: string) => monthIndex(value) ?? 0;
  const newest = (a: Dated, b: Dated) => month(b.start) - month(a.start);
  const dates = (x: Dated) => ({
    period: `${formatMonth(x.start, lang)} – ${formatMonth(x.end, lang)}`,
    months: Math.max(1, month(x.end) - month(x.start)),
  });
  const jobs = experience.map((x) => localize(x, lang)).sort(newest);
  const degrees = education.map((x) => localize(x, lang)).sort(newest);
  const longest = Math.max(...jobs.map((job) => dates(job).months));
  const shown = (slugs: string[]) =>
    slugs.flatMap((slug) => projects.find((p) => p.slug === slug && p.poster) ?? []).map((p) => localize(p, lang));

  return (
    <section className="p2-journey band" id="journey">
      <Strata
        title={t.journeyTitle}
        education={t.education}
        jobs={jobs.map((job, i) => ({
          ...dates(job),
          name: job.company,
          role: job.role,
          rock: ROCKS[i % ROCKS.length],
          minor: i >= MAIN,
          fossil: dates(job).months === longest,
          open: i === 0,
          detail: (
            <div className="st-detail">
              <div>
                <p className="st-summary">{job.summary}</p>
                {job.highlights.length > 0 && (
                  <ul className="st-points">
                    {job.highlights.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
                <p className="st-facts">
                  <span>{job.location}</span>
                  {job.href && (
                    <a href={job.href} target="_blank" rel="noreferrer">
                      <bdi>{job.href.replace(/^https?:\/\/(www\.)?|\/$/g, "")}</bdi> ↗
                    </a>
                  )}
                </p>
                <ul className="st-stack" dir="ltr">
                  {job.stack.map((tech) => (
                    <li key={tech}>{tech}</li>
                  ))}
                </ul>
              </div>
              <Made lang={lang} t={t} projects={shown(job.projects)} />
            </div>
          ),
        }))}
        degrees={degrees.map((degree, i) => {
          const [thesis] = degree.thesis ? shown([THESIS]) : [];
          return {
            ...dates(degree),
            name: degree.degree,
            role: degree.institution,
            rock: BEDROCK[Math.min(i, BEDROCK.length - 1)],
            fossil: i === degrees.length - 1,
            detail: degree.thesis && (
              <div className="st-detail">
                <div>
                  <p className="st-summary">
                    <bdi lang="en">{degree.thesis}</bdi>
                  </p>
                  {thesis && <p className="st-more">{thesis.summary}</p>}
                </div>
                <Made lang={lang} t={t} projects={thesis ? [thesis] : []} />
              </div>
            ),
          };
        })}
      />
    </section>
  );
}

/** The projects of a layer. The first plays by itself, another when pointed at. */
function Made({ lang, t, projects }: Props & { projects: SiteProject[] }) {
  if (!projects.length) return null;
  return (
    <div className="st-made">
      {projects.map((p, i) => (
        <Link key={p.slug} href={pathFor(lang, `/projects/${p.slug}`)}>
          <div className="st-shot">
            <Media
              project={p}
              sizes={projects.length > 1 ? "(max-width:600px) 90vw, 22rem" : "(max-width:900px) 90vw, 38rem"}
              hover={i > 0}
            />
          </div>
          <strong>{p.title}</strong>
          <span>
            {caseStudy(p.slug) ? t.viewCase : t.viewProject} <i aria-hidden="true">↗</i>
          </span>
        </Link>
      ))}
    </div>
  );
}

export function About({ lang, t }: Props) {
  return (
    <section className="p2-about band" id="about" aria-label={t.aboutTitle}>
      <header className="page-head" data-reveal>
        <div>
          <h2>{t.aboutTitle}</h2>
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
