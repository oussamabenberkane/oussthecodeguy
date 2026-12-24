"use client";

import { useEffect, useRef, useState } from "react";
import { joinHoverPlay } from "@/components/hover-play";

const FADE = 0.7; // seconds of crossfade at the loop point
const CHARCOAL_BACKDROP_CLIPS = new Set([
  "/projects/ids-delivery.mp4",
]);

/**
 * Muted, auto-playing video that loops without a visible jump.
 * Two copies of the clip are stacked; just before the active one ends the
 * other starts from 0 and the two crossfade. Plays only while on screen and
 * not at all under prefers-reduced-motion (the poster stays).
 * With `hover`, it also waits for its card's turn (see hover-play.ts) and
 * resumes where it stopped.
 */
export default function LoopVideo({
  src,
  start = 0,
  poster,
  label,
  className,
  hover = false,
}: {
  src: string;
  start?: number; // second to open on, so the first frame matches the poster
  poster: string;
  label?: string;
  className?: string;
  hover?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const a = useRef<HTMLVideoElement>(null);
  const b = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false); // load the file only when close
  const [ready, setReady] = useState(false);
  const [mine, setMine] = useState(false); // this card's turn to play

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scene = el.closest("[data-scene]"); // may be covered by the next one
    let visible = false;
    let turn = !hover;
    let raf = 0;
    let pauseTimer = 0;
    let active: "a" | "b" = "a";
    const vids = () => ({ a: a.current, b: b.current });

    const swap = () => {
      const v = vids();
      const from = v[active];
      const to = v[active === "a" ? "b" : "a"];
      if (!from || !to) return;
      to.currentTime = 0;
      to.style.opacity = "1";
      void to.play().catch(() => {});
      from.style.opacity = "0";
      active = active === "a" ? "b" : "a";
      window.clearTimeout(pauseTimer);
      pauseTimer = window.setTimeout(() => {
        if (from !== vids()[active]) from.pause();
      }, FADE * 1000 + 100);
    };

    const tick = () => {
      const cur = vids()[active];
      if (cur && cur.duration && cur.duration - cur.currentTime <= FADE)
        swap();
      raf = requestAnimationFrame(tick);
    };

    const run = () => {
      cancelAnimationFrame(raf);
      const cur = vids()[active];
      if (turn && visible && !scene?.hasAttribute("data-covered") && !document.hidden && !reduce.matches && cur) {
        cur.style.opacity = "1";
        void cur.play().catch(() => {});
        raf = requestAnimationFrame(tick);
      } else {
        vids().a?.pause();
        vids().b?.pause();
      }
    };

    // Warm nearby clips, but only decode and animate clips in the viewport.
    const preload = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !reduce.matches) setNear(true);
      },
      { rootMargin: "200px 0px" },
    );
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !reduce.matches) setNear(true);
      run();
    });
    preload.observe(el);
    io.observe(el);
    const leave = hover
      ? joinHoverPlay(el.closest(".card") ?? el, (next) => {
          setMine(next);
          if (turn === next) return;
          turn = next;
          run();
        })
      : undefined;
    const onMotion = () => {
      if (visible && !reduce.matches) setNear(true);
      run();
    };
    scene?.addEventListener("cover", run);
    document.addEventListener("visibilitychange", run);
    reduce.addEventListener("change", onMotion);
    return () => {
      leave?.();
      io.disconnect();
      preload.disconnect();
      scene?.removeEventListener("cover", run);
      document.removeEventListener("visibilitychange", run);
      reduce.removeEventListener("change", onMotion);
      window.clearTimeout(pauseTimer);
      vids().a?.pause();
      vids().b?.pause();
      cancelAnimationFrame(raf);
    };
  }, [near, hover]);

  const props = {
    muted: true,
    playsInline: true,
    // A waiting card needs no more than its length and first frame.
    preload: hover && !mine ? ("metadata" as const) : ("auto" as const),
    "aria-hidden": true,
    tabIndex: -1,
    poster,
  };
  return (
    <div
      ref={box}
      className={"loopvideo " + (className ?? "")}
      data-ready={ready}
      data-playing={(hover && mine && ready) || undefined}
      data-blend-backdrop={CHARCOAL_BACKDROP_CLIPS.has(src) || undefined}
      data-framed={src === "/projects/sila.mp4" || undefined}
      style={{ backgroundImage: `url(${poster})` }}
      role="img"
      aria-label={label}
    >
      {near && (
        <>
          <video
            ref={a}
            src={src}
            {...props}
            onLoadedMetadata={(e) => {
              if (start) e.currentTarget.currentTime = start;
            }}
            onPlaying={() => setReady(true)}
            style={{ opacity: 1 }}
          />
          <video ref={b} src={src} {...props} style={{ opacity: 0 }} />
        </>
      )}
      {hover && <span className="play-mark" aria-hidden="true" />}
    </div>
  );
}
