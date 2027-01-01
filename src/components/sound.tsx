"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

/**
 * Ambient track: "Everything In Its Right Place", trimmed to start where the
 * vocal enters ("Everything…") and loop. The source is a trimmed copy in
 * /public/everything.mp3 (cut from 0:34.8 of the original).
 *
 * Off until the visitor turns it on with the navbar button. That choice is
 * remembered: on a later page load we try to resume, and since browsers refuse
 * audio before a user gesture, fall back to the first click / tap / key press.
 */
const SRC = "/everything.mp3";
const TARGET_VOLUME = 0.28;
const FADE_MS = 1800;
const STORAGE_KEY = "p2-sound";

type SoundState = {
  playing: boolean;
  toggle: () => void;
  /** Silence it while something else is heard, without changing the visitor's choice. */
  hold: (on: boolean) => void;
};

const SoundContext = createContext<SoundState>({
  playing: false,
  toggle: () => {},
  hold: () => {},
});

export const useSound = () => useContext(SoundContext);

export function SoundProvider({ children }: { children: ReactNode }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const fade = useRef<number>(0);
  const wanted = useRef(false); // has the visitor asked for sound?
  const held = useRef(false); // is the reel heard instead?
  const [playing, setPlaying] = useState(false);

  const fadeTo = useCallback((to: number, then?: () => void) => {
    const el = audio.current;
    if (!el) return;
    cancelAnimationFrame(fade.current);
    const from = el.volume;
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / FADE_MS);
      el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) fade.current = requestAnimationFrame(step);
      else then?.();
    };
    fade.current = requestAnimationFrame(step);
  }, []);

  const start = useCallback(async () => {
    const el = audio.current;
    if (!el || held.current) return false;
    try {
      el.volume = 0;
      await el.play();
      fadeTo(TARGET_VOLUME);
      setPlaying(true);
      return true;
    } catch {
      return false; // blocked until a gesture
    }
  }, [fadeTo]);

  const stop = useCallback(() => {
    fadeTo(0, () => audio.current?.pause());
    setPlaying(false);
  }, [fadeTo]);

  useEffect(() => {
    wanted.current = localStorage.getItem(STORAGE_KEY) === "on";
    if (!wanted.current) return;
    let cancelled = false;
    const events = ["pointerdown", "keydown", "touchend", "click"] as const;
    const release = () =>
      events.forEach((e) => window.removeEventListener(e, onGesture, true));
    async function onGesture() {
      if (cancelled || !wanted.current) return release();
      if (await start()) release();
    }
    void start().then((ok) => {
      if (!ok && !cancelled)
        events.forEach((e) =>
          window.addEventListener(e, onGesture, { capture: true, passive: true }),
        );
    });
    return () => {
      cancelled = true;
      release();
    };
  }, [start]);

  // Be polite: pause while the tab is hidden, resume when it comes back.
  useEffect(() => {
    const onVisibility = () => {
      const el = audio.current;
      if (!el) return;
      if (document.hidden) el.pause();
      else if (wanted.current && playing) void el.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [playing]);

  const toggle = useCallback(() => {
    if (playing) {
      wanted.current = false;
      localStorage.setItem(STORAGE_KEY, "off");
      stop();
    } else {
      wanted.current = true;
      localStorage.setItem(STORAGE_KEY, "on");
      void start();
    }
  }, [playing, start, stop]);

  const hold = useCallback(
    (on: boolean) => {
      if (held.current === on) return;
      held.current = on;
      if (on) stop();
      else if (wanted.current) void start();
    },
    [start, stop],
  );

  const value = useMemo(() => ({ playing, toggle, hold }), [playing, toggle, hold]);

  return (
    <SoundContext.Provider value={value}>
      {children}
      <audio ref={audio} src={SRC} loop preload="none" />
    </SoundContext.Provider>
  );
}

export function SoundButton({
  onLabel,
  offLabel,
  title,
}: {
  onLabel: string;
  offLabel: string;
  title: string;
}) {
  const { playing, toggle } = useSound();
  return (
    <button
      type="button"
      className="p2-sound"
      data-on={playing}
      onClick={toggle}
      aria-pressed={playing}
      aria-label={title}
      title={title}
    >
      <span className="p2-eq" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="p2-sound-label">{playing ? onLabel : offLabel}</span>
    </button>
  );
}
