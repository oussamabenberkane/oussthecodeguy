// The vertical reel at /reel: its files and the words around it. The videos are
// made by scripts/reel; give a new render a new number, browsers keep the old one.
// Each file runs half a second past REEL_SECONDS, into its own start, so that the
// player can hand over from one copy to the next (reel-player.tsx).

import type { Lang } from "./i18n";

export const REEL_SECONDS = 22;
export const REEL_DATE = "2027-01-01";
export const reelVideo = (lang: Lang) => `/reel/reel-${lang}-5.mp4`;
export const reelPoster = (lang: Lang) => `/reel/reel-${lang}-5.jpg`;
export const reelMusic = "/reel/reel-music-4.m4a";
export const reelPreview = (lang: Lang) => `/og/reel-${lang}.jpg`;

/** The moments of the video beside it, in seconds; `slug` is the project's page. */
export const REEL_CHAPTERS: { id: string; from: number; to: number; color: string; slug?: string }[] = [
  { id: "voteer", from: 2.1, to: 4.75, color: "#7fd09a", slug: "voteer-platform" },
  { id: "wedey", from: 5.05, to: 7.75, color: "#b9a2ff", slug: "wedey" },
  { id: "sila", from: 8.05, to: 10.75, color: "#6fd0d8", slug: "sila" },
  { id: "layers", from: 11.15, to: 17.25, color: "#c3d5dd" },
  { id: "contact", from: 17.6, to: 21.1, color: "#bcf345" },
];

export type ReelText = {
  title: string;
  intro: string;
  description: string; // for search results and link previews
  label: string; // what the video shows, for someone who can't see it
  play: string;
  pause: string;
  soundOn: string;
  soundOff: string;
  projects: string;
  hint: string; // shown while the browser waits for a press before it allows sound
  watch: string; // the button in the hero
  length: string;
  chapters: string;
  names: string[]; // one per chapter, and a line about each
  notes: string[];
  project: string;
};

export const reelText: Record<Lang, ReelText> = {
  en: {
    title: "Follow the dot",
    intro:
      "My work in 22 seconds: a voting platform, AI interviews for recruiters, a 3D city for real estate, and the five layers behind them.",
    description:
      "Oussama Benberkane’s work in a 22-second video: Voteer, Wedey, Sila, and the five layers of software behind them.",
    label:
      "A green dot drops through a basketball hoop, votes on a Voteer ballot, listens to a Wedey interview, lands on a plot of land in Sila, falls through five layers of software, and ends as the dot in oussamabenberkane.com.",
    play: "Play",
    pause: "Pause",
    soundOn: "Turn sound on",
    soundOff: "Turn sound off",
    projects: "See the projects",
    hint: "Click or tap for sound",
    watch: "Watch the reel",
    length: "22 s",
    chapters: "In this reel",
    names: ["Voteer", "Wedey", "Sila", "Five layers", "Your project"],
    notes: ["Online voting", "Interviews led by AI", "Real estate, on a map and in 3D", "From interface to cloud", "Let’s get to the point"],
    project: "Project",
  },
  fr: {
    title: "Suivez le point",
    intro:
      "Mon travail en 22 secondes : une plateforme de vote, des entretiens menés par l’IA, une ville en 3D pour l’immobilier, et les cinq couches derrière.",
    description:
      "Le travail d’Oussama Benberkane en une vidéo de 22 secondes : Voteer, Wedey, Sila et les cinq couches logicielles derrière.",
    label:
      "Un point vert traverse un panier de basket, vote sur un bulletin Voteer, écoute un entretien Wedey, se pose sur un terrain dans Sila, tombe à travers cinq couches logicielles et devient le point de oussamabenberkane.com.",
    play: "Lire",
    pause: "Pause",
    soundOn: "Activer le son",
    soundOff: "Couper le son",
    projects: "Voir les projets",
    hint: "Cliquez ou touchez pour le son",
    watch: "Voir le reel",
    length: "22 s",
    chapters: "Dans ce reel",
    names: ["Voteer", "Wedey", "Sila", "Cinq couches", "Votre projet"],
    notes: ["Le vote en ligne", "Des entretiens menés par l’IA", "L’immobilier, sur la carte et en 3D", "De l’interface au cloud", "À mettre au point ensemble"],
    project: "Projet",
  },
  ar: {
    title: "اتبع النقطة",
    intro: "عملي في 22 ثانية: منصة تصويت، ومقابلات توظيف يقودها الذكاء الاصطناعي، ومدينة ثلاثية الأبعاد للعقارات، والطبقات الخمس وراءها.",
    description: "أعمال أسامة بن بركان في فيديو من 22 ثانية: Voteer وWedey وSila والطبقات البرمجية الخمس وراءها.",
    label:
      "نقطة خضراء تسقط في سلة كرة السلة، ثم تصوّت على ورقة Voteer، وتستمع إلى مقابلة في Wedey، وتحطّ على قطعة أرض في Sila، وتعبر خمس طبقات برمجية، وتنتهي نقطةً في العنوان oussamabenberkane.com.",
    play: "تشغيل",
    pause: "إيقاف مؤقت",
    soundOn: "تشغيل الصوت",
    soundOff: "كتم الصوت",
    projects: "شاهد المشاريع",
    hint: "انقر أو المس لتشغيل الصوت",
    watch: "شاهد الفيديو",
    length: "22 ثانية",
    chapters: "في هذا الفيديو",
    names: ["Voteer", "Wedey", "Sila", "خمس طبقات", "مشروعك"],
    notes: ["التصويت الإلكتروني", "مقابلات يقودها الذكاء الاصطناعي", "عقارات على الخريطة وثلاثية الأبعاد", "من الواجهة إلى السحابة", "لنضع النقاط على الحروف"],
    project: "المشروع",
  },
};
