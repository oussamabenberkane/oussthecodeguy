"use client";

// The reel over the whole screen, opened by a press on the hero's picture or by the
// button under the text. The room stays where it is and only Oussama changes: he
// comes apart and lands as the reel (reel-morph.ts), and closing plays it backwards.
// The press that opens it also lets the sound start.

import Image from "next/image";
import { type RefObject, useEffect, useRef, useState } from "react";
import ReelPlayer from "@/components/reel-player";
import { wakeReelSound } from "@/components/reel-sound";
import { dirOf, type Lang } from "@/lib/i18n";
import { reelPoster, reelText } from "@/lib/reel";
import type { Box, Morph, Ramp, View } from "./reel-morph";

const OPEN = "reel:open";
/** Opens the reel; false when it can't. Call it inside the press, for the sound. */
export const openReel = () => !window.dispatchEvent(new CustomEvent(OPEN, { cancelable: true }));

const smooth = (from: number, to: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const wait = (ms: number) => new Promise<null>((done) => setTimeout(() => done(null), ms));
const boxOf = (el: Element): Box => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { x: left, y: top, w: width, h: height };
};

/** The scene and the reel's first picture, loaded once. */
async function loadArt(lang: Lang) {
  const poster = new window.Image();
  poster.src = reelPoster(lang);
  const [{ createMorph }] = await Promise.all([import("./reel-morph"), poster.decode()]);
  return { createMorph, poster };
}

/** The shade and the melting edge that the hero's CSS lays over its photo. */
function heroLight(hero: Box, frame: Box, rtl: boolean): Pick<View, "across" | "down" | "fade"> {
  const y = (share: number) => hero.y + hero.h * share;
  if (window.matchMedia("(max-width: 800px)").matches) {
    return {
      across: { at: [0, 1, 2], dark: [0, 0, 0] },
      down: { at: [y(0.18), y(0.42), hero.y + Math.min(1.18 * window.innerWidth, hero.h * 0.84)], dark: [0, 0.33, 1] },
      fade: [frame.y + frame.h * 0.55, frame.y + frame.h],
    };
  }
  const x = (share: number) => hero.x + hero.w * (rtl ? 1 - share : share);
  const across: Ramp = { at: [x(0), x(0.39), x(0.72)], dark: [0.9, 0.67, 0] };
  if (rtl) {
    across.at.reverse();
    across.dark.reverse();
  }
  return {
    across,
    down: { at: [y(0.45), y(0.72), y(1)], dark: [0, 0.46, 0.93] },
    fade: [y(1) - Math.min(176, 0.18 * window.innerHeight), y(1)],
  };
}

export default function ReelPopup({
  lang,
  closeLabel,
  photo,
  room,
}: {
  lang: Lang;
  closeLabel: string;
  photo: RefObject<HTMLImageElement | null>; // him, cut out
  room: RefObject<HTMLDivElement | null>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  const art = useRef<ReturnType<typeof loadArt> | null>(null);
  const leave = useRef(() => {});
  const [phase, setPhase] = useState<"closed" | "moving" | "open">("closed");
  const shown = phase !== "closed";

  // Ready before the first press, and out of the way of the page's own loading.
  useEffect(() => {
    const prepare = () => {
      art.current ??= loadArt(lang);
      art.current.catch(() => (art.current = null));
    };
    const later = setTimeout(prepare, 2000);
    const open = (event: Event) => {
      event.preventDefault();
      wakeReelSound();
      prepare();
      setPhase((now) => (now === "closed" ? "moving" : now));
    };
    window.addEventListener(OPEN, open);
    return () => {
      clearTimeout(later);
      window.removeEventListener(OPEN, open);
    };
  }, [lang]);

  useEffect(() => {
    if (!shown) return;
    const modal = dialog.current!, backdrop = plane.current!;
    const person = photo.current!, page = room.current!;
    const frame = modal.querySelector<HTMLElement>(".reel-frame")!;
    const hero = page.closest(".hero")!, crop = page.closest(".photo-frame")!;
    const rtl = dirOf(lang) === "rtl";
    if (!modal.open) modal.showModal();

    let morph: Morph | undefined;
    let p = 0, way = 1, raf = 0, last = 0, gone = false;

    const paint = () => {
      // The room starts exactly where the page has it, and fills the screen at the end.
      const from = boxOf(page), to = { x: backdrop.offsetLeft, y: backdrop.offsetTop, w: backdrop.offsetWidth };
      const rest = 1 - smooth(0, 0.9, p);
      const grow = 1 + (from.w / to.w - 1) * rest;
      backdrop.style.transform = `translate(${(from.x - to.x) * rest}px, ${(from.y - to.y) * rest}px) scale(${grow})`;
      modal.style.setProperty("--in", smooth(0, morph ? 0.35 : 1, p).toFixed(3));
      if (!morph) return;
      const radius = parseFloat(getComputedStyle(frame).borderTopLeftRadius) || 0;
      morph.draw(p, { person: boxOf(person), reel: boxOf(frame), radius, ...heroLight(boxOf(hero), boxOf(crop), rtl) });
      person.style.visibility = "hidden";
    };
    const tick = (now: number) => {
      // A busy moment makes the film longer; it never skips a part of it.
      const length = morph ? (way > 0 ? 1900 : 1250) : 320;
      p = Math.max(0, Math.min(1, p + (way * Math.min(34, now - last)) / length));
      last = now;
      paint();
      if (way < 0 && p === 0) return modal.close();
      if (way > 0 && p === 1) return setPhase("open");
      raf = requestAnimationFrame(tick);
    };
    const run = () => {
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    leave.current = () => {
      if (way < 0) return;
      way = -1;
      const video = modal.querySelector<HTMLVideoElement>('video[data-front="true"]');
      try {
        if (p === 1 && video && video.readyState > 1) morph?.picture(video);
      } catch {} // the first picture does as well
      paint();
      setPhase("moving");
      run();
    };

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    void Promise.race([reduce ? null : art.current, wait(700)])
      .catch(() => null)
      .then((ready) => {
        if (gone) return;
        try {
          if (ready && person.naturalWidth) {
            morph = ready.createMorph(canvas.current!, person, ready.poster, frame.offsetWidth, rtl);
          }
        } catch {} // no WebGL: a plain fade
        modal.dataset.plain = String(!morph);
        run();
      });

    // The page behind stays where it is, scrollbar included, or he would land beside himself.
    const freeze = (event: Event) => event.preventDefault();
    const keys = (event: KeyboardEvent) => {
      if (/^(Arrow(Up|Down)|Page(Up|Down)|Home|End)$/.test(event.key)) event.preventDefault();
    };
    modal.addEventListener("wheel", freeze, { passive: false });
    modal.addEventListener("keydown", keys);
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      modal.removeEventListener("wheel", freeze);
      modal.removeEventListener("keydown", keys);
      person.style.visibility = "";
      morph?.dispose();
    };
  }, [shown, lang, photo, room]);

  if (!shown) return null;
  return (
    <dialog
      ref={dialog}
      className="reel-dialog"
      data-phase={phase}
      dir={dirOf(lang)}
      aria-label={reelText[lang].title}
      onCancel={(event) => {
        event.preventDefault();
        leave.current();
      }}
      onClose={() => setPhase("closed")}
      onClick={(event) => {
        if (!(event.target as Element).closest(".reel-frame")) leave.current();
      }}
    >
      <div className="reel-room" aria-hidden="true">
        <div ref={plane}>
          <Image src="/hero/room.webp" fill sizes="100vw" loading="eager" draggable={false} alt="" />
        </div>
      </div>
      <canvas ref={canvas} aria-hidden="true" />
      <ReelPlayer lang={lang} start={phase === "open"} asked />
      <button type="button" className="reel-close" aria-label={closeLabel}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
    </dialog>
  );
}
