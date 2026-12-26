"use client";

import Image from "next/image";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { joinHoverPlay } from "@/components/hover-play";
import { pickClip } from "@/lib/clips";

const FADE = 0.7; // seconds of crossfade at the loop point
const WARM = 8; // seconds before the loop point when the second copy starts loading
const CHARCOAL_BACKDROP_CLIPS = new Set([
  "/projects/ids-delivery.mp4",
]);

// The poster fills the box behind the videos. These keep the page's rules for
// ordinary pictures (dimming, zoom on hover, shadows) off it.
const POSTER: CSSProperties = {
  objectFit: "cover",
  objectPosition: "center",
  maxHeight: "none",
  borderRadius: 0,
  boxShadow: "none",
  filter: "none",
  transform: "none",
  transition: "none",
};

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
  sizes = hover ? "(max-width:700px) 95vw, 45vw" : "(max-width:900px) 95vw, 60vw",
  eager = false,
}: {
  src: string;
  start?: number; // second to open on, so the first frame matches the poster
  poster: string;
  label?: string;
  className?: string;
  hover?: boolean;
  sizes?: string; // how wide the poster is shown
  eager?: boolean; // load the poster at once: it is in view when the page opens
}) {
  const box = useRef<HTMLDivElement>(null);
  const a = useRef<HTMLVideoElement>(null);
  const b = useRef<HTMLVideoElement>(null);
  const [clip, setClip] = useState(""); // the file to play, once close enough to load it
  const [still, setStill] = useState<string>(); // the poster at the size the browser picked
  const [ready, setReady] = useState(false);
  const [mine, setMine] = useState(false); // this card's turn to play

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let gone = false;
    const warm = () => {
      if (reduce.matches) return;
      void pickClip(src).then((file) => {
        if (!gone) setClip(file);
      });
    };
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
      const v = vids();
      const cur = v[active];
      const next = v[active === "a" ? "b" : "a"];
      const left = cur?.duration ? cur.duration - cur.currentTime : Infinity;
      if (left <= WARM && next?.preload === "none") {
        next.preload = "auto";
        next.load();
      }
      if (left <= FADE) swap();
      raf = requestAnimationFrame(tick);
    };

    const run = () => {
      cancelAnimationFrame(raf);
      const cur = vids()[active];
      if (turn && visible && !document.hidden && !reduce.matches && cur) {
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
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) warm();
      },
      { rootMargin: "200px 0px" },
    );
    // A busy page can report several changes at once: the last one is current.
    const io = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) warm();
      run();
    });
    preload.observe(el);
    io.observe(el);
    const leave = hover
      ? joinHoverPlay(el.closest(".card, .md-shot") ?? el, (next) => {
          setMine(next);
          if (!next && !turn) return;
          turn = next;
          // Look again rather than trust the last report, and start again even if
          // it already had the turn: pointing at a stopped card must play it.
          if (next) {
            const r = el.getBoundingClientRect();
            visible = r.bottom > 0 && r.top < window.innerHeight;
            if (visible) warm();
          }
          run();
        })
      : undefined;
    const onMotion = () => {
      if (visible) warm();
      run();
    };
    document.addEventListener("visibilitychange", run);
    reduce.addEventListener("change", onMotion);
    return () => {
      gone = true;
      leave?.();
      io.disconnect();
      preload.disconnect();
      document.removeEventListener("visibilitychange", run);
      reduce.removeEventListener("change", onMotion);
      window.clearTimeout(pauseTimer);
      vids().a?.pause();
      vids().b?.pause();
      cancelAnimationFrame(raf);
    };
  }, [clip, src, hover]);

  const props = {
    muted: true,
    playsInline: true,
    "aria-hidden": true,
    tabIndex: -1,
    poster: still,
  };
  return (
    <div
      ref={box}
      className={"loopvideo " + (className ?? "")}
      data-ready={ready}
      data-playing={(hover && mine && ready) || undefined}
      data-blend-backdrop={CHARCOAL_BACKDROP_CLIPS.has(src) || undefined}
      data-framed={src === "/projects/sila.mp4" || undefined}
      role="img"
      aria-label={label}
    >
      <Image
        src={poster}
        alt=""
        fill
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        draggable={false}
        style={POSTER}
        onLoad={(e) => setStill(e.currentTarget.currentSrc)}
      />
      {clip && (
        <>
          <video
            ref={a}
            src={clip}
            {...props}
            // A waiting card needs no more than its length and first frame.
            preload={hover && !mine ? "metadata" : "auto"}
            onLoadedMetadata={(e) => {
              if (start) e.currentTarget.currentTime = start;
            }}
            onPlaying={() => setReady(true)}
            style={{ opacity: 1 }}
          />
          {/* Loaded shortly before the loop point, so nobody downloads the clip twice at once. */}
          <video ref={b} src={clip} {...props} preload="none" style={{ opacity: 0 }} />
        </>
      )}
      {hover && <span className="play-mark" aria-hidden="true" />}
    </div>
  );
}
