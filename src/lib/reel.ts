// The vertical reel at /reel: its files and the words around it. The videos are
// made by scripts/reel; give a new render a new number, browsers keep the old one.

import type { Lang } from "./i18n";

export const REEL_SECONDS = 22;
export const REEL_DATE = "2027-01-01";
export const reelVideo = (lang: Lang) => `/reel/reel-${lang}-3.mp4`;
export const reelPoster = (lang: Lang) => `/reel/reel-${lang}-3.jpg`;
export const reelPreview = (lang: Lang) => `/og/reel-${lang}.jpg`;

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
  },
};
