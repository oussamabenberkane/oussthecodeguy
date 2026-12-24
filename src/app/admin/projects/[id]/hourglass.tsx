"use client";

// The timer as sand. A focus round drains the upper glass; a timer without a
// limit fills the lower one, an hour to a glass. Pausing holds every grain where
// it is. Everything is drawn from the time worked, so a reload shows the same.
// Each style draws its own: glass-sand.tsx and glass-noir.tsx.

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { ActiveTimer } from "@/lib/work";
import { useHallStyle } from "../switch";
import { H, W } from "./glass";
import { drawNoir, NoirBack, NoirFrame } from "./glass-noir";
import { drawSand, SandFrame } from "./glass-sand";

const HOUR = 3600;

/** What is in the glasses after `seconds`: shares from 0 to 1. */
function sandAt(seconds: number, target: number | null): { upper: number; lower: number } {
  if (target) {
    const gone = Math.min(1, Math.max(0, seconds / target));
    return { upper: 1 - gone, lower: gone };
  }
  return { upper: 0, lower: (Math.max(0, seconds) % HOUR) / HOUR };
}

const STILL = "(prefers-reduced-motion: reduce)";
const useStill = () =>
  useSyncExternalStore(
    (notify) => {
      const query = matchMedia(STILL);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => matchMedia(STILL).matches,
    () => true,
  );

const FRAME = 1000 / 30;
/** Seconds Noir takes to slow to a stop on pause, and to pick up again. */
const SLOWING = 0.7;

export function Hourglass({ timer, round }: { timer: ActiveTimer | null; round: number | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  /** When the server's figure arrived: the sand counts on from there. */
  const began = useRef(0);
  /** Seconds of falling so far. It only moves while the timer does. */
  const fallen = useRef(0);
  const pace = useRef(0);
  const noir = useHallStyle() === "noir";
  const still = useStill();
  const on = !!timer;
  const running = !!timer && !timer.paused;
  const worked = timer?.seconds ?? 0;
  const target = timer ? timer.target : round;

  // On its own, and first: changing the style must not restart the count.
  useEffect(() => {
    began.current = performance.now();
  }, [on, running, worked, target]);

  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c) return;
    c.setTransform(2, 0, 0, 2, 0, 0);
    const draw = noir ? drawNoir : drawSand;
    const goal = running ? 1 : 0;
    if (!noir || still) pace.current = goal;
    const paint = (now: number) => {
      const seconds = worked + (running ? (now - began.current) / 1000 : 0);
      const over = !!target && seconds >= target;
      draw(c, {
        ...sandAt(seconds, target),
        falling: on && !still && !over ? (target ? "round" : "pour") : null,
        time: fallen.current,
        pace: pace.current,
      });
    };
    let last = performance.now();
    paint(last);
    if (still) {
      if (!running) return;
      const id = setInterval(() => paint(performance.now()), 10_000);
      return () => clearInterval(id);
    }
    if (!running && pace.current === 0) return;
    let id = requestAnimationFrame(function next(now) {
      id = requestAnimationFrame(next);
      if (now - last < FRAME - 2) return;
      const step = Math.min(0.1, (now - last) / 1000);
      last = now;
      pace.current = goal ? Math.min(1, pace.current + step / SLOWING) : Math.max(0, pace.current - step / SLOWING);
      fallen.current += step * pace.current;
      paint(now);
      if (!running && pace.current === 0) cancelAnimationFrame(id);
    });
    return () => cancelAnimationFrame(id);
  }, [on, running, worked, target, still, noir]);

  return (
    <div className="wk-glass" aria-hidden="true">
      {noir && <NoirBack />}
      <canvas ref={canvas} width={W * 2} height={H * 2} />
      {noir ? <NoirFrame /> : <SandFrame />}
    </div>
  );
}
