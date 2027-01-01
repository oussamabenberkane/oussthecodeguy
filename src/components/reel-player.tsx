"use client";

// The vertical reel and its chapters, on /reel and in the hero's popup. It plays when
// it comes into view, sound included as soon as the browser allows it, and never
// ends: the file runs half a second past its loop point, and a second copy takes over
// inside that half second. Under prefers-reduced-motion it waits for a press.

import { type CSSProperties, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { followReel, reelSoundRuns, wakeReelSound } from "@/components/reel-sound";
import { useSound } from "@/components/sound";
import { pathFor, type Lang } from "@/lib/i18n";
import { REEL_CHAPTERS, REEL_SECONDS, reelPoster, reelText, reelVideo } from "@/lib/reel";
import { initTracking, trackEvent, trackSection } from "@/lib/track";
import "./reel-player.css";

const KEY = "p2-reel-sound"; // "off" once a visitor has turned the sound off
const TAKEOVER = 0.2; // how far past the loop point the other copy takes over
const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown"] as const;

const stored = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};
const chapterAt = (t: number) => REEL_CHAPTERS.findIndex((c) => t >= c.from && t < c.to);

export default function ReelPlayer({ lang }: { lang: Lang }) {
  const t = reelText[lang];
  const src = reelVideo(lang);
  const frame = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const copies = useRef<(HTMLVideoElement | null)[]>([]);
  const front = useRef(0);
  const stopped = useRef(false); // paused by the visitor, so scrolling back doesn't restart it
  const wanted = useRef(true);
  const unlocking = useRef(false); // this press only brings the sound
  const tried = useRef(false); // one did and no sound came: the next ones work as usual
  const [playing, setPlaying] = useState(false);
  const [loud, setLoud] = useState(false); // is the sound heard?
  const [asked, setAsked] = useState(true); // should it be?
  const [chapter, setChapter] = useState(-1);
  const { hold } = useSound();

  useEffect(() => {
    initTracking("reel"); // does nothing on the home page, which has begun already
    trackSection("reel");
    const box = frame.current;
    const [first, second] = copies.current;
    if (!box || !first || !second) return;
    stopped.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    wanted.current = stored() !== "off";

    let seen = false;
    let handing = false;
    let cue: "none" | "waiting" | "ready" = "none"; // is the other copy ready to take over?
    let shown = { playing: false, chapter: -1, loud: false, asked: true };
    const current = () => copies.current[front.current]!;
    const resume = () => {
      if (seen && !document.hidden && !stopped.current) void current().play().catch(() => {});
    };

    const io = new IntersectionObserver(
      (entries) => {
        seen = entries[entries.length - 1].isIntersecting;
        if (seen) resume();
        else current().pause();
      },
      { threshold: 0.35 },
    );
    io.observe(box);
    const onVisibility = () => {
      if (!document.hidden) {
        wake(); // a phone may have stopped the sound meanwhile
        return resume();
      }
      current().pause();
      followReel(false, 0);
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Some browsers allow sound at once; the others with the first press or key.
    const wake = () => {
      if (wanted.current && !reelSoundRuns()) wakeReelSound();
    };
    wake();
    GESTURES.forEach((name) => window.addEventListener(name, wake, { capture: true, passive: true }));

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const video = current();
      const other = copies.current[1 - front.current]!;
      const at = video.currentTime;
      if (!video.paused) {
        if (at > REEL_SECONDS / 2 && !other.src) {
          other.preload = "auto";
          other.src = src;
          other.load();
        }
        if (at > REEL_SECONDS - 3 && cue === "none" && other.src) {
          // Phones load the pictures only once a video plays, so it plays for a moment
          // behind the first one.
          cue = "waiting";
          void other
            .play()
            .catch(() => {})
            .then(() => {
              other.pause();
              other.currentTime = TAKEOVER;
              cue = "ready";
            });
        }
        if (at >= REEL_SECONDS + TAKEOVER - 0.04 && !handing && cue === "ready" && !other.seeking && other.readyState > 1) {
          handing = true;
          void other.play().catch(() => {});
        }
        if (handing && !other.paused && other.currentTime > TAKEOVER + 0.01) {
          handing = false;
          cue = "none";
          front.current = 1 - front.current;
          other.dataset.front = "true";
          video.dataset.front = "false";
          video.pause();
        }
      }
      if (video === current() && video.ended) {
        video.currentTime = video.duration - REEL_SECONDS; // the other copy was late
        void video.play().catch(() => {});
      }
      const now = current();
      const moment = now.currentTime % REEL_SECONDS;
      const on = !now.paused && now.readyState > 2;
      const pace = followReel(on && wanted.current, moment);
      if (now.playbackRate !== pace) now.playbackRate = pace;
      list.current?.style.setProperty("--at", moment.toFixed(2));
      const next = { playing: !now.paused, chapter: chapterAt(moment), loud: wanted.current && reelSoundRuns(), asked: wanted.current };
      if (next.playing !== shown.playing) setPlaying(next.playing);
      if (next.chapter !== shown.chapter) setChapter(next.chapter);
      if (next.loud !== shown.loud) setLoud(next.loud);
      if (next.asked !== shown.asked) setAsked(next.asked);
      shown = next;
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      GESTURES.forEach((name) => window.removeEventListener(name, wake, { capture: true }));
      followReel(false, 0);
    };
  }, [src]);

  // The site's own music waits while the reel can be heard.
  const sounding = loud && playing;
  useEffect(() => {
    hold(sounding);
    return () => hold(false);
  }, [sounding, hold]);

  const noteUnlocking = () => {
    if (reelSoundRuns()) tried.current = false;
    unlocking.current = wanted.current && !reelSoundRuns() && !tried.current;
  };

  function toggle() {
    const el = copies.current[front.current];
    if (!el) return;
    if (!el.paused && unlocking.current) {
      tried.current = true;
      return;
    }
    stopped.current = !el.paused;
    if (el.paused) void el.play().catch(() => {});
    else el.pause();
  }

  function toggleSound() {
    if (unlocking.current) {
      tried.current = true;
      return;
    }
    const on = !wanted.current;
    wanted.current = on;
    try {
      localStorage.setItem(KEY, on ? "on" : "off");
    } catch {}
    if (!on) return;
    wakeReelSound();
    trackEvent("reel_sound");
  }

  function jump(i: number) {
    const el = copies.current[front.current];
    if (!el) return;
    el.currentTime = REEL_CHAPTERS[i].from;
    stopped.current = false;
    void el.play().catch(() => {});
  }

  const tone = { "--tone": REEL_CHAPTERS[chapter]?.color ?? "#bcf345" } as CSSProperties;

  return (
    <>
      <div className="reel-player" ref={frame} style={tone} onPointerDownCapture={noteUnlocking} onKeyDownCapture={noteUnlocking}>
        <div className="reel-frame">
          {[0, 1].map((i) => (
            <video
              key={i}
              ref={(el) => {
                copies.current[i] = el;
              }}
              data-front={i === 0}
              src={i === 0 ? src : undefined}
              poster={i === 0 ? reelPoster(lang) : undefined}
              width={1080}
              height={1920}
              muted
              playsInline
              preload={i === 0 ? "auto" : "none"}
              aria-label={i === 0 ? t.label : undefined}
              aria-hidden={i === 1 || undefined}
              onClick={toggle}
            />
          ))}
          {playing && asked && !loud && <span className="reel-hint">{t.hint}</span>}
        </div>
        <div className="reel-controls">
          <button type="button" onClick={toggle} aria-label={playing ? t.pause : t.play} title={playing ? t.pause : t.play}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
              <path d={playing ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 5l11 7-11 7z"} />
            </svg>
          </button>
          <button type="button" onClick={toggleSound} aria-label={loud ? t.soundOff : t.soundOn} title={loud ? t.soundOff : t.soundOn}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M4 9.5v5h3.5L12 18.5v-13l-4.5 4z" fill="currentColor" />
              <path
                d={loud ? "M15 9a4.2 4.2 0 0 1 0 6M17.5 6.5a7.8 7.8 0 0 1 0 11" : "M15.5 9.5l5 5M20.5 9.5l-5 5"}
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>
      <ol className="reel-chapters" ref={list} aria-label={t.chapters}>
        {REEL_CHAPTERS.map((c, i) => (
          <li
            key={c.id}
            aria-current={i === chapter ? "step" : undefined}
            style={{ "--tone": c.color, "--from": c.from, "--to": c.to } as CSSProperties}
          >
            <button type="button" onClick={() => jump(i)}>
              <strong>{t.names[i]}</strong>
              <span>{t.notes[i]}</span>
            </button>
            {c.slug && (
              <Link href={pathFor(lang, `/projects/${c.slug}`)} aria-label={`${t.project} ${t.names[i]}`}>
                {t.project} <span aria-hidden="true">↗</span>
              </Link>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}
