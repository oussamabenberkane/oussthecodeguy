// Titles, descriptions and link previews for the public pages.

import type { Metadata } from "next";
import { SITE, alternates, pathFor, type Lang } from "./i18n";
import { translations } from "./translations";

const HOME: Record<Lang, { title: string; description: string; locale: string }> = {
  en: {
    title: "Oussama Benberkane — Software Engineer, AI & Product Builder",
    description:
      "Multidisciplinary engineer and AI product builder working across backend systems, cloud infrastructure, and full-stack digital products.",
    locale: "en_US",
  },
  fr: {
    title: "Oussama Benberkane — Ingénieur logiciel, IA et produits numériques",
    description:
      "Ingénieur multidisciplinaire spécialisé dans les systèmes backend, le cloud et les produits numériques intégrant l’intelligence artificielle.",
    locale: "fr_FR",
  },
  ar: {
    title: "أسامة بن بركان — مهندس برمجيات وذكاء اصطناعي",
    description:
      "مهندس برمجيات متعدد التخصصات يعمل على الأنظمة الخلفية والبنية السحابية والمنتجات الرقمية والذكاء الاصطناعي.",
    locale: "ar_DZ",
  },
};

/** Metadata for one page: its own title, description, preview image and language links. */
export function pageMetadata(
  lang: Lang,
  path: string,
  page: { title: string; description: string; image?: string; imageAlt?: string },
): Metadata {
  const { title, description } = page;
  const image = {
    url: page.image ?? "/og/home.jpg",
    width: 1200,
    height: 630,
    alt: page.imageAlt ?? "Oussama Benberkane",
  };
  return {
    title,
    description,
    alternates: { canonical: pathFor(lang, path), languages: alternates(path) },
    openGraph: {
      title,
      description,
      url: pathFor(lang, path),
      siteName: "oussamabenberkane.com",
      locale: HOME[lang].locale,
      type: "website",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      creator: "@oussbytheway",
      images: [image.url],
    },
  };
}

const SECTIONS = {
  skills: {
    at: 1, // its place in the navbar
    en: "What I build: full-stack platforms, AI features and cloud systems, and the tools I use for them.",
    fr: "Ce que je construis : plateformes full-stack, fonctions d’IA et systèmes cloud, et les outils que j’utilise.",
    ar: "ما أبنيه: منصات متكاملة وميزات ذكاء اصطناعي وأنظمة سحابية، والأدوات التي أستعملها.",
  },
  journey: {
    at: 2,
    en: "The jobs I have held and what I studied, on one timeline.",
    fr: "Les postes que j’ai occupés et mes études, sur une même frise.",
    ar: "الوظائف التي شغلتها ودراستي، على خط زمني واحد.",
  },
  about: {
    at: 3,
    en: "Off the clock in Béjaïa: music, basketball, games, code and books.",
    fr: "En dehors du travail à Béjaïa : musique, basket, jeux, code et livres.",
    ar: "خارج العمل في بجاية: الموسيقى وكرة السلة والألعاب والبرمجة والكتب.",
  },
};

/** Metadata for the page of one section. */
export function sectionMetadata(lang: Lang, section: keyof typeof SECTIONS): Metadata {
  const page = SECTIONS[section];
  const name = lang === "ar" ? "أسامة بن بركان" : "Oussama Benberkane";
  return pageMetadata(lang, `/${section}`, {
    title: `${translations[lang].nav[page.at]} — ${name}`,
    description: page[lang],
  });
}

/** Defaults for every page of a language, and the home page's own metadata. */
export function siteMetadata(lang: Lang): Metadata {
  return {
    metadataBase: new URL(SITE),
    ...pageMetadata(lang, "/", HOME[lang]),
    keywords: [
      "Oussama Benberkane",
      "oussamabenberkane",
      "software engineer",
      "backend engineer",
      "full stack developer",
      "Java",
      "Spring Boot",
      "TypeScript",
      "React",
      "Next.js",
      "Django",
      "Python",
      "PostgreSQL",
      "AWS",
      "Algeria",
      "Béjaïa",
      "remote engineer",
      "AI integration",
      "product engineer",
      "portfolio",
    ],
    authors: [{ name: "Oussama Benberkane", url: SITE }],
    creator: "Oussama Benberkane",
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large" },
    },
  };
}
