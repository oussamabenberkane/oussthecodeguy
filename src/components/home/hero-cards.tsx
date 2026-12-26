// Four shortcuts in the hero, to the sections below, each with one fact from it.
// Clicks are counted by the listener in track.ts, through data-card.

import type { CSSProperties } from "react";
import type { Lang } from "@/lib/i18n";
import "./hero-cards.css";

const facts = {
  en: {
    work: (n: number) => `${n} projects`,
    skills: "Full-stack, AI, cloud",
    now: "Now at",
    last: "Last at",
    about: "Béjaïa, Algeria",
  },
  fr: {
    work: (n: number) => `${n} projets`,
    skills: "Full-stack, IA, cloud",
    now: "Chez",
    last: "Avant chez",
    about: "Béjaïa, Algérie",
  },
  ar: {
    // Arabic changes the noun with the number, so the number follows it.
    work: (n: number) => `المشاريع: ${n}`,
    skills: "تطوير متكامل، ذكاء اصطناعي، سحابة",
    now: "حاليًا في",
    last: "سابقًا في",
    about: "بجاية، الجزائر",
  },
};

export default function HeroCards({
  lang,
  nav,
  projects,
  job,
  style,
}: {
  lang: Lang;
  nav: string[];
  projects: number;
  job?: { company: string; end: string };
  style?: CSSProperties;
}) {
  const t = facts[lang];
  const current = /^(present|aujourd|حتى)/i.test(job?.end ?? "");
  const cards = [
    { id: "work", title: nav[0], fact: t.work(projects) },
    { id: "skills", title: nav[1], fact: t.skills },
    {
      id: "journey",
      title: nav[2],
      fact: job && (
        <>
          {current ? t.now : t.last} <bdi>{job.company}</bdi>
        </>
      ),
    },
    { id: "about", title: nav[3], fact: t.about },
  ];
  return (
    <ul className="hero-cards" data-load style={style}>
      {cards.map((card) => (
        <li key={card.id}>
          <a href={`#${card.id}`} data-card={card.id}>
            <strong>
              {card.title} <i aria-hidden="true">↓</i>
            </strong>
            <span>{card.fact}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
