import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { caseStudies, getCaseStudy, projectSlug } from "@/lib/case-studies";
import { projects, profile } from "@/lib/portfolio";
import { Geist } from "next/font/google";
import LoopVideo from "@/components/loop-video";
import { SoundButton } from "@/components/sound";
import StudyTracker from "@/components/study-tracker";
import "../../portfolio2.css";
import "./study.css";
const body = Geist({ subsets: ["latin"], variable: "--p2-sans" });

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return projects.map((project) => ({ slug: projectSlug(project.title) }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const study = getCaseStudy(slug);
  if (!study) return {};
  return {
    title: `${study.title} — Case study | Oussama Benberkane`,
    description: study.context,
    alternates: { canonical: `/projects/${slug}` },
  };
}
export default async function StudyPage({ params }: Props) {
  const { slug } = await params;
  const study = getCaseStudy(slug);
  if (!study) notFound();
  const project = projects.find((p) => projectSlug(p.title) === slug);
  const detailed = caseStudies.some((item) => item.slug === slug);
  const next =
    projects[(projects.findIndex((p) => p === project) + 1) % projects.length];
  return (
    <main className={body.variable + " study-page"}>
      <StudyTracker slug={slug} />
      <a className="study-skip" href="#story">
        Skip to case study
      </a>
      <header className="study-nav">
        <Link className="mark" href="/" aria-label="Back to portfolio">
          Ouss<span className="study-dot">.</span>
        </Link>
        <Link href="/#work">← All projects</Link>
        <SoundButton
          onLabel="Sound on"
          offLabel="Sound off"
          title="Toggle ambient sound"
        />
        <a className="action" href={`mailto:${profile.email}`}>
          Collaborate ↗
        </a>
      </header>
      <section className="study-hero" id="story">
        <p className="study-kicker">{study.eyebrow}</p>
        <h1>{study.title}</h1>
        <p className="study-intro">{study.context}</p>
        <div className="study-meta">
          <span>
            {project?.year} / {project?.tags.join(" · ")}
          </span>
          <span>{project?.stack.join(" / ")}</span>
        </div>
      </section>
      {project?.poster && (
        <figure className="study-media">
          {project.video ? (
            <LoopVideo
              src={project.video}
              poster={project.poster}
              label={study.title + " demo"}
            />
          ) : (
            <Image
              className="project-picture"
              data-blend-backdrop={project.blendPicture || undefined}
              src={project.poster}
              alt={study.title + " homepage"}
              width={1440}
              height={900}
              sizes="90vw"
            />
          )}
        </figure>
      )}
      {detailed && (
        <>
          <section className="study-editorial">
            <div>
              <p className="study-kicker">01 / THE QUESTION</p>
              <h2>What needed to work?</h2>
            </div>
            <p>{study.challenge}</p>
          </section>
          <section className="study-architecture">
            <div className="study-architecture-head">
              <p className="study-kicker">02 / SYSTEM MAP</p>
              <h2>Architecture, in context.</h2>
              <p>
                Select a component to see how it connects to the rest of the
                system.
              </p>
            </div>
            <div className="study-nodes">
              {study.diagram.nodes.map((n, i) => (
                <details key={n} className="study-node">
                  <summary>
                    <span>0{i + 1}</span>
                    <strong>{n}</strong>
                    <span aria-hidden="true">＋</span>
                  </summary>
                  <p>Connected components</p>
                  <ul>
                    {study.diagram.edges
                      .filter(([a, b]) => a === i || b === i)
                      .map(([a, b], j) => (
                        <li key={j}>{study.diagram.nodes[a === i ? b : a]}</li>
                      ))}
                  </ul>
                </details>
              ))}
            </div>
          </section>
          <section className="study-editorial">
            <div>
              <p className="study-kicker">03 / ENGINEERING</p>
              <h2>Decisions and delivery.</h2>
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
              <p className="study-kicker">04 / OUTCOME</p>
              <h2>What shipped.</h2>
            </div>
            <p>{study.result}</p>
          </section>
        </>
      )}
      <section className="study-ending">
        {detailed && (
          <>
            <p className="study-kicker">05 / REFLECTION</p>
            <blockquote>{study.reflection}</blockquote>
          </>
        )}
        <div className="study-next">
          <a
            href={project?.href ?? "/#work"}
            target={project?.href ? "_blank" : undefined}
            rel={project?.href ? "noopener noreferrer" : undefined}
          >
            {project?.href ? "Visit project ↗" : "View all projects"}
          </a>
          <Link href={"/projects/" + projectSlug(next.title)}>
            Next · {next.title} →
          </Link>
        </div>
      </section>
      <footer className="study-footer">
        <span>© 2026 Oussama Benberkane</span>
        <Link href="/">Return to portfolio ↑</Link>
      </footer>
    </main>
  );
}
