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

export type ReelText = {
  title: string;
  description: string; // for search results and link previews
  label: string; // what the video shows, for someone who can't see it
  play: string;
  pause: string;
  hint: string; // shown while the browser waits for a press before it allows sound
  watch: string; // the button in the hero
  length: string;
};

export const reelText: Record<Lang, ReelText> = {
  en: {
    title: "Follow the dot",
    description:
      "Oussama Benberkane’s work in a 22-second video: Voteer, Wedey, Sila, and the five layers of software behind them.",
    label:
      "A green dot drops through a basketball hoop, votes on a Voteer ballot, listens to a Wedey interview, lands on a plot of land in Sila, falls through five layers of software, and ends as the dot in oussamabenberkane.com.",
    play: "Play",
    pause: "Pause",
    hint: "Click or tap for sound",
    watch: "Watch the reel",
    length: "22 s",
  },
  fr: {
    title: "Suivez le point",
    description:
      "Le travail d’Oussama Benberkane en une vidéo de 22 secondes : Voteer, Wedey, Sila et les cinq couches logicielles derrière.",
    label:
      "Un point vert traverse un panier de basket, vote sur un bulletin Voteer, écoute un entretien Wedey, se pose sur un terrain dans Sila, tombe à travers cinq couches logicielles et devient le point de oussamabenberkane.com.",
    play: "Lire",
    pause: "Pause",
    hint: "Cliquez ou touchez pour le son",
    watch: "Voir le reel",
    length: "22 s",
  },
  ar: {
    title: "اتبع النقطة",
    description: "أعمال أسامة بن بركان في فيديو من 22 ثانية: Voteer وWedey وSila والطبقات البرمجية الخمس وراءها.",
    label:
      "نقطة خضراء تسقط في سلة كرة السلة، ثم تصوّت على ورقة Voteer، وتستمع إلى مقابلة في Wedey، وتحطّ على قطعة أرض في Sila، وتعبر خمس طبقات برمجية، وتنتهي نقطةً في العنوان oussamabenberkane.com.",
    play: "تشغيل",
    pause: "إيقاف مؤقت",
    hint: "انقر أو المس لتشغيل الصوت",
    watch: "شاهد الفيديو",
    length: "22 ثانية",
  },
};
