"use client";

// The reel itself: it starts muted when it comes into view, loops, and waits for
// a press under prefers-reduced-motion. Its sound takes over from the site's.

import { useEffect, useRef, useState } from "react";
import { useSound } from "@/components/sound";
import type { ReelText } from "@/lib/reel";
import { initTracking, trackEvent, trackSection } from "@/lib/track";

export default function ReelPlayer({ src, poster, t }: { src: string; poster: string; t: ReelText }) {
  const video = useRef<HTMLVideoElement>(null);
  const stopped = useRef(false); // paused by the visitor, so scrolling back doesn't restart it
  const [playing, setPlaying] = useState(false);
  const [loud, setLoud] = useState(false);
  const ambient = useSound();

  useEffect(() => {
    initTracking("reel");
    trackSection("reel");
    const el = video.current;
    if (!el) return;
    stopped.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[entries.length - 1].isIntersecting) el.pause();
        else if (!stopped.current) void el.play().catch(() => {});
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function toggle() {
    const el = video.current;
    if (!el) return;
    stopped.current = !el.paused;
    if (el.paused) void el.play().catch(() => {});
    else el.pause();
  }

  function toggleSound() {
    const el = video.current;
    if (!el) return;
    const on = el.muted;
    el.muted = !on;
    setLoud(on);
    if (!on) return;
    if (ambient.playing) ambient.toggle();
    // Whoever asks for the sound wants to hear it from the start.
    el.currentTime = 0;
    stopped.current = false;
    void el.play().catch(() => {});
    trackEvent("reel_sound");
  }

  return (
    <div className="reel-player">
      <video
        ref={video}
        src={src}
        poster={poster}
        width={1080}
        height={1920}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={t.label}
        onClick={toggle}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <div className="reel-controls">
        <button type="button" onClick={toggle} aria-label={playing ? t.pause : t.play} title={playing ? t.pause : t.play}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
            <path d={playing ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 5l11 7-11 7z"} />
          </svg>
        </button>
        <button type="button" onClick={toggleSound}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M4 9.5v5h3.5L12 18.5v-13l-4.5 4z" fill="currentColor" />
            <path
              d={loud ? "M15 9a4.2 4.2 0 0 1 0 6M17.5 6.5a7.8 7.8 0 0 1 0 11" : "M15.5 9.5l5 5M20.5 9.5l-5 5"}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          {loud ? t.soundOff : t.soundOn}
        </button>
      </div>
    </div>
  );
}
