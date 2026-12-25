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

// The map's scale. The years before the first job take less room than the
// working ones, and the room after today belongs to whatever still goes on.
const STUDY_YEARS = 0.6;
const TODAY = 86; // percent
const SHORT = 6; // months: a job shorter than this is a thin bar

/** Puts each bar on the first line that is free when it starts, from line `first` down. */
function lanes<T extends { start: number; end: number }>(bars: T[], first: number) {
  const ends: number[] = [];
  const placed = new Map<T, number>();
  for (const bar of [...bars].sort((a, b) => a.start - b.start)) {
    const free = ends.findIndex((end) => end <= bar.start);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = bar.end;
    placed.set(bar, first + lane);
  }
  return { of: (bar: T) => placed.get(bar)!, next: first + ends.length };
}

export function Journey({
  lang,
  t,
  projects,
  experience,
  education,
}: Props & Pick<SiteContent, "projects" | "experience" | "education">) {
  const month = (value: string) => monthIndex(value) ?? 0;
  const period = (x: Dated) => `${formatMonth(x.start, lang)} – ${formatMonth(x.end, lang)}`;
  const newest = (a: Dated, b: Dated) => month(b.start) - month(a.start);
  const jobs = experience.map((x) => localize(x, lang)).sort(newest);
  const degrees = education.map((x) => localize(x, lang)).sort(newest);

  const now = month("Present");
  const from = Math.min(...[...jobs, ...degrees].map((x) => month(x.start)));
  const work = Math.min(now, ...jobs.map((x) => month(x.start)));
  const room = (value: number) => (Math.min(value, work) - from) * STUDY_YEARS + Math.max(0, value - work);
  const at = (value: number) => Math.min(100, Math.round((room(value) / room(now)) * TODAY * 10) / 10);
  const goesOn = (x: Dated) => /^present$/i.test(x.end);
  const bar = (x: Dated) => ({ start: at(month(x.start)), end: goesOn(x) ? 100 : at(month(x.end)) });

  const jobBars = jobs.map((job) => {
    const now = goesOn(job);
    return { ...bar(job), now, minor: !now && month(job.end) - month(job.start) < SHORT };
  });
  const main = lanes(jobBars.filter((x) => !x.minor), 0);
  // A short job's name stands beside it, so each has a line to itself.
  const minor = jobBars.filter((x) => x.minor);
  const jobLanes = main.next + minor.length;
  const degreeBars = degrees.map(bar);
  const studies = lanes(degreeBars, jobLanes);

  const years = [];
  for (let year = Math.floor(from / 12) + 1; at(year * 12) < TODAY - 5; year++)
    years.push({ year, at: at(year * 12) });

  return (
    <section className="p2-journey band" id="journey">
      <div className="band-in">
        <CareerMap
          title={t.journeyTitle}
          jobs={jobs.map((job, i) => ({
            ...jobBars[i],
            lane: jobBars[i].minor ? main.next + minor.indexOf(jobBars[i]) : main.of(jobBars[i]),
            company: job.company,
            role: job.role,
            period: period(job),
          }))}
          education={t.education}
          degrees={degrees.map((e, i) => ({
            ...degreeBars[i],
            lane: studies.of(degreeBars[i]),
            degree: e.degree,
            institution: e.institution,
            period: period(e),
          }))}
          years={years}
          today={{ label: formatMonth("Present", lang), at: TODAY }}
          lanes={studies.next}
          jobLanes={jobLanes}
          rtl={lang === "ar"}
        >
          {jobs.map((job) => {
            const made = job.projects.flatMap((slug) => projects.find((p) => p.slug === slug && p.poster) ?? []);
            return (
              <div className="xp-detail" key={job.company + job.start}>
                <div>
                  <p className="xp-role">{job.role}</p>
                  <p className="xp-meta">
                    <bdi className="xp-where">{job.company}</bdi>
                    <span className="xp-where">{period(job)}</span>
                    <span>{job.location}</span>
                    {job.href && (
                      <a href={job.href} target="_blank" rel="noreferrer">
                        <bdi>{job.href.replace(/^https?:\/\/(www\.)?|\/$/g, "")}</bdi> ↗
                      </a>
                    )}
                  </p>
                  <p className="xp-summary">{job.summary}</p>
                </div>
                {made.length > 0 && (
                  <div className="xp-made">
                    {made.map((p, i) => (
                      <Link key={p.slug} href={pathFor(lang, `/projects/${p.slug}`)}>
                        <div className="xp-shot">
                          <Media
                            project={p}
                            sizes={i ? "(max-width:900px) 90vw, 15rem" : "(max-width:900px) 90vw, 50vw"}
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
                )}
                <div className="xp-did">
                  {job.highlights.length > 0 && (
                    <ul className="xp-points">
                      {job.highlights.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                  )}
                  <div className="xp-stack" dir="ltr">
                    {job.stack.map((tech) => (
                      <span key={tech}>{tech}</span>
                    ))}
                  </div>
                </div>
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
