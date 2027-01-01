"use client";

// The hero's way to the reel: a popup over the whole screen. The press that opens it
// also lets the sound start. Without JavaScript, or in a new tab, it leads to /reel.

import { type MouseEvent, useEffect, useRef, useState } from "react";
import ReelPlayer from "@/components/reel-player";
import { wakeReelSound } from "@/components/reel-sound";
import { dirOf, pathFor, type Lang } from "@/lib/i18n";
import { reelPoster, reelText } from "@/lib/reel";

export default function ReelButton({ lang, closeLabel }: { lang: Lang; closeLabel: string }) {
  const t = reelText[lang];
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  // Its first picture is there before the popup, so it never opens on an empty frame.
  useEffect(() => {
    const later = setTimeout(() => {
      new Image().src = reelPoster(lang);
    }, 1500);
    return () => clearTimeout(later);
  }, [lang]);

  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);

  function show(e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    wakeReelSound();
    setOpen(true);
  }

  return (
    <>
      <a className="reel-open" href={pathFor(lang, "/reel")} aria-haspopup="dialog" onClick={show}>
        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
          <path d="M7 4l13 8-13 8z" />
        </svg>
        {t.watch} <small>{t.length}</small>
      </a>
      {open && (
        <dialog ref={dialog} className="reel-dialog" dir={dirOf(lang)} aria-label={t.title} onClose={() => setOpen(false)}>
          <button type="button" className="reel-close" aria-label={closeLabel} onClick={() => dialog.current?.close()}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          <ReelPlayer lang={lang} />
        </dialog>
      )}
    </>
  );
}
