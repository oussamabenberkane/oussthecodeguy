"use client";

// The hero's written way to the reel, for whoever doesn't think of pressing the
// picture. Without JavaScript, or in a new tab, it leads to /reel.

import { pathFor, type Lang } from "@/lib/i18n";
import { reelText } from "@/lib/reel";
import { openReel } from "./reel-popup";

export default function ReelButton({ lang }: { lang: Lang }) {
  const t = reelText[lang];
  return (
    <a
      className="reel-open"
      href={pathFor(lang, "/reel")}
      aria-haspopup="dialog"
      onClick={(e) => {
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && openReel()) e.preventDefault();
      }}
    >
      <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
        <path d="M7 4l13 8-13 8z" />
      </svg>
      {t.watch} <small>{t.length}</small>
    </a>
  );
}
