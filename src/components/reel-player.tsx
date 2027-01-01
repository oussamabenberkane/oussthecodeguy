"use client";

// The vertical reel and nothing else, on /reel and in the hero's popup. It plays when
// it comes into view, always with its sound (as soon as the browser allows it), and
// never ends: the file runs half a second past its loop point, and a second copy takes
// over inside that half second. A press pauses it. Under prefers-reduced-motion it
// waits for a press, unless one has already `asked` for it.

import { useEffect, useRef, useState } from "react";
import { followReel, reelSoundRuns, wakeReelSound } from "@/components/reel-sound";
import { useSound } from "@/components/sound";
import type { Lang } from "@/lib/i18n";
import { REEL_SECONDS, reelPoster, reelText, reelVideo } from "@/lib/reel";
import { initTracking, trackSection } from "@/lib/track";
import "./reel-player.css";

const TAKEOVER = 0.2; // how far past the loop point the other copy takes over
const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown"] as const;

export default function ReelPlayer({
  lang,
  start = true,
  asked = false,
}: {
  lang: Lang;
  start?: boolean; // false while the popup is still building its first picture
  asked?: boolean;
}) {
  const t = reelText[lang];
  const src = reelVideo(lang);
  const frame = useRef<HTMLDivElement>(null);
  const copies = useRef<(HTMLVideoElement | null)[]>([]);
  const front = useRef(0);
  const stopped = useRef(false); // paused by the visitor, so scrolling back doesn't restart it
  const started = useRef(start);
  const begin = useRef(() => {});
  const unlocking = useRef(false); // this press only brings the sound
  const tried = useRef(false); // one did and no sound came: the next ones work as usual
  const [playing, setPlaying] = useState(false);
  const [loud, setLoud] = useState(false); // is the sound heard?
  const [resting, setResting] = useState(false); // does it wait for a press?
  const { hold } = useSound();

  useEffect(() => {
    initTracking("reel"); // does nothing on the home page, which has begun already
    trackSection("reel");
    const box = frame.current;
    const [first, second] = copies.current;
    if (!box || !first || !second) return;
    stopped.current = !asked && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let seen = false;
    let handing = false;
    let cue: "none" | "waiting" | "ready" = "none"; // is the other copy ready to take over?
    let shown = { playing: false, loud: false, resting: false };
    const current = () => copies.current[front.current]!;
    const resume = () => {
      if (seen && started.current && !document.hidden && !stopped.current) void current().play().catch(() => {});
    };
    begin.current = () => {
      if (started.current) resume();
      else current().pause();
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
      if (!reelSoundRuns()) wakeReelSound();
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
      const pace = followReel(on, moment);
      if (now.playbackRate !== pace) now.playbackRate = pace;
      const next = { playing: !now.paused, loud: reelSoundRuns(), resting: stopped.current };
      if (next.playing !== shown.playing) setPlaying(next.playing);
      if (next.loud !== shown.loud) setLoud(next.loud);
      if (next.resting !== shown.resting) setResting(next.resting);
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
  }, [src, asked]);

  useEffect(() => {
    started.current = start;
    begin.current();
  }, [start]);

  // The site's own music waits while the reel can be heard.
  const sounding = loud && playing;
  useEffect(() => {
    hold(sounding);
    return () => hold(false);
  }, [sounding, hold]);

  const noteUnlocking = () => {
    if (reelSoundRuns()) tried.current = false;
    unlocking.current = !reelSoundRuns() && !tried.current;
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

  return (
    <div className="reel-frame" ref={frame} onPointerDownCapture={noteUnlocking} onKeyDownCapture={noteUnlocking}>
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
        />
      ))}
      <button type="button" className="reel-press" onClick={toggle} aria-label={playing ? t.pause : t.play}>
        {resting && (
          <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true">
            <path d="M8 5l11 7-11 7z" />
          </svg>
        )}
      </button>
      {playing && !loud && <span className="reel-hint">{t.hint}</span>}
    </div>
  );
}
