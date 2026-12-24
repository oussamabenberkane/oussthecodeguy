"use client";

// The timer as sand. A focus round drains the upper glass; a timer without a
// limit fills the lower one, an hour to a glass. Pausing holds every grain where
// it is. Everything is drawn from the time worked, so a reload shows the same.

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { ActiveTimer } from "@/lib/work";

const W = 200;
const H = 300;
const MID = W / 2;
const NECK = H / 2;
/** Height and widest half-width of one glass. */
const TALL = 118;
const WIDE = 74;
const HOLE = 3.5;
/** A "full" glass still leaves some air above the sand. */
const FULL = 0.84;
const HOUR = 3600;

/** Half the width of the glass, `u` of the way from the neck to the cap. */
function half(u: number): number {
  const shoulder = 0.72;
  const f = u < shoulder ? Math.sin((Math.PI / 2) * (u / shoulder)) ** 1.15 : 1 - 0.13 * ((u - shoulder) / (1 - shoulder)) ** 2;
  return HOLE + (WIDE - HOLE) * f;
}

const STEPS = 80;
/** Share of the glass below each height, counted from the neck. */
const BELOW: number[] = [0];
for (let i = 1; i <= STEPS; i++) BELOW.push(BELOW[i - 1] + half((i - 0.5) / STEPS));
for (let i = 0; i <= STEPS; i++) BELOW[i] /= BELOW[STEPS] || 1;

/** How far from the neck a glass is when this share of it lies nearer the neck. */
export function reach(share: number): number {
  const i = BELOW.findIndex((s) => s >= share);
  if (i <= 0) return i === 0 ? 0 : 1;
  return (i - 1 + (share - BELOW[i - 1]) / (BELOW[i] - BELOW[i - 1])) / STEPS;
}

/** One glass as a path; `side` is -1 for the upper one and 1 for the lower one. */
function glass(side: 1 | -1): string {
  const at = (i: number, x: 1 | -1) => `${(MID + x * half(i / 24)).toFixed(1)} ${(NECK + side * (i / 24) * TALL).toFixed(1)}`;
  const up = Array.from({ length: 25 }, (_, i) => at(i, -1));
  const down = Array.from({ length: 25 }, (_, i) => at(24 - i, 1));
  return `M${[...up, ...down].join("L")}Z`;
}
const UPPER = glass(-1);
const LOWER = glass(1);

/** What is in the glasses after `seconds`: shares from 0 to 1. */
export function sandAt(seconds: number, target: number | null): { upper: number; lower: number } {
  if (target) {
    const gone = Math.min(1, Math.max(0, seconds / target));
    return { upper: 1 - gone, lower: gone };
  }
  return { upper: 0, lower: (Math.max(0, seconds) % HOUR) / HOUR };
}

/** The same "random" number for a grain in every frame. */
const seeded = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const GRAINS = Array.from({ length: 70 }, (_, i) => ({
  start: seeded(i, 1),
  speed: 0.85 + seeded(i, 2) * 0.5,
  drift: seeded(i, 3) * 2 - 1,
  size: 0.7 + seeded(i, 4) * 0.9,
  bright: seeded(i, 5) > 0.55,
}));
const SPECKS = Array.from({ length: 900 }, (_, i) => ({
  x: seeded(i, 6) * W,
  y: seeded(i, 7) * H,
  dark: seeded(i, 8) > 0.45,
}));

function heap(c: CanvasRenderingContext2D, bulb: string, edge: number, middle: number, from: number, to: number) {
  c.save();
  c.clip(new Path2D(bulb));
  c.beginPath();
  c.moveTo(0, edge);
  c.quadraticCurveTo(MID * 0.62, edge + (middle - edge) * 0.25, MID, middle);
  c.quadraticCurveTo(MID * 1.38, edge + (middle - edge) * 0.25, W, edge);
  c.lineTo(W, to);
  c.lineTo(0, to);
  c.closePath();
  c.clip();
  const sand = c.createLinearGradient(0, from, 0, to);
  sand.addColorStop(0, "#ffd27a");
  sand.addColorStop(0.25, "#f0a33a");
  sand.addColorStop(1, "#a4501a");
  c.fillStyle = sand;
  c.fillRect(0, 0, W, H);
  for (const s of SPECKS) {
    c.fillStyle = s.dark ? "#6b2c0c66" : "#ffe7ae80";
    c.fillRect(s.x, s.y, 1.1, 1.1);
  }
  c.restore();
}

function draw(c: CanvasRenderingContext2D, sand: { upper: number; lower: number }, falling: "round" | "pour" | null, time: number) {
  c.clearRect(0, 0, W, H);
  if (sand.upper > 0.002) {
    const surface = NECK - reach(sand.upper * FULL) * TALL;
    // The middle sinks first, as it does in a real one.
    const dip = sand.upper < 1 ? Math.min(20, (NECK - surface) * 0.45) : 3;
    heap(c, UPPER, surface, surface + dip, surface, NECK);
  }
  const floor = NECK + TALL;
  let landing = floor;
  if (sand.lower > 0.0005) {
    const edge = NECK + reach(1 - sand.lower * FULL) * TALL;
    landing = Math.max(NECK + 14, edge - Math.min(24, (floor - edge) * 0.7 + 3));
    heap(c, LOWER, edge, landing, landing, floor);
  }
  if (!falling) return;

  const top = falling === "pour" ? NECK - TALL : NECK - 2;
  const drop = landing - top;
  const thread = c.createLinearGradient(0, top, 0, landing);
  thread.addColorStop(0, "#f0a33a");
  thread.addColorStop(1, "#ffd27a66");
  c.fillStyle = thread;
  c.fillRect(MID - 0.9, top, 1.8, drop);
  for (const g of GRAINS) {
    const p = (g.start + time * g.speed * (150 / Math.max(60, drop))) % 1;
    const y = top + drop * p ** 1.7;
    const room = Math.abs(y - NECK) < 12 ? 1.6 : 4;
    c.fillStyle = g.bright ? "#fff0c4" : "#f5b14c";
    c.fillRect(MID + g.drift * room * (0.35 + p * 0.65) - g.size / 2, y, g.size, g.size * 1.9);
  }
  // A few grains jump where the stream lands.
  for (const g of GRAINS.slice(0, 16)) {
    const p = (g.start + time * g.speed * 1.4) % 1;
    c.fillStyle = `rgba(255, 210, 122, ${1 - p})`;
    c.fillRect(MID + g.drift * 20 * p, landing - 13 * Math.sin(p * Math.PI) * (g.bright ? 1 : 0.6), 1.2, 1.2);
  }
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

export function Hourglass({ timer, round }: { timer: ActiveTimer | null; round: number | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  /** Seconds of falling so far. It only moves while the timer does. */
  const fallen = useRef(0);
  const still = useStill();
  const on = !!timer;
  const running = !!timer && !timer.paused;
  const worked = timer?.seconds ?? 0;
  const target = timer ? timer.target : round;

  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c) return;
    c.setTransform(2, 0, 0, 2, 0, 0);
    const began = performance.now();
    const paint = (now: number) => {
      const seconds = worked + (running ? (now - began) / 1000 : 0);
      const over = !!target && seconds >= target;
      draw(c, sandAt(seconds, target), on && !still && !over ? (target ? "round" : "pour") : null, fallen.current);
    };
    paint(began);
    if (!running) return;
    if (still) {
      const id = setInterval(() => paint(performance.now()), 10_000);
      return () => clearInterval(id);
    }
    let last = began;
    let id = requestAnimationFrame(function next(now) {
      id = requestAnimationFrame(next);
      if (now - last < FRAME - 2) return;
      fallen.current += Math.min(0.1, (now - last) / 1000);
      last = now;
      paint(now);
    });
    return () => cancelAnimationFrame(id);
  }, [on, running, worked, target, still]);

  return (
    <div className="wk-glass" aria-hidden="true">
      <canvas ref={canvas} width={W * 2} height={H * 2} />
      <svg viewBox={`0 0 ${W} ${H}`}>
        <defs>
          <linearGradient id="wk-iron" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5b4a40" />
            <stop offset="0.45" stopColor="#332a26" />
            <stop offset="1" stopColor="#191513" />
          </linearGradient>
          <linearGradient id="wk-post" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#1a1614" />
            <stop offset="0.4" stopColor="#6a4c3a" />
            <stop offset="1" stopColor="#171312" />
          </linearGradient>
        </defs>
        {/* posts, forged with a barb in the middle */}
        <g fill="url(#wk-post)" stroke="#0a0908" strokeWidth="0.8">
          <path d="M13 26h8l-1.5 100 6.5 24-6.5 24 1.5 100h-8l1.5-100-9-24 9-24z" />
          <path d="M187 26h-8l1.5 100-6.5 24 6.5 24-1.5 100h8l-1.5-100 9-24-9-24z" />
        </g>
        {/* the glass, over the sand */}
        <g fill="#cfd8dc0a" stroke="#d8d2c4" strokeOpacity="0.5" strokeWidth="1.4">
          <path d={UPPER} />
          <path d={LOWER} />
        </g>
        <g fill="none" stroke="#fff" strokeLinecap="round" strokeOpacity="0.32" strokeWidth="2.4">
          <path d="M40 48c-6 18-3 38 9 54" />
          <path d="M37 232c-1-14 3-26 11-37" />
        </g>
        {/* caps: slabs of iron with chipped edges and a spike at each end */}
        <g fill="url(#wk-iron)" stroke="#8a5233" strokeWidth="1">
          <path d="M8 32 2 14l12 6 5-14 7 9 26-3 4 3 38-1 6-12 6 12 41 1 5-3 23 3 6-9 6 14 11-6-6 18-28 1-3 3-44-3-52 2-5-2z" />
          <path d="M8 268 2 286l12-6 5 14 7-9 22 3 7-3 39 1 6 12 6-12 37-1 7 3 25-3 6 9 6-14 11 6-6-18-25-1-5-3-47 3-53-2-4 2z" />
        </g>
        <path d="M31 24h137M30 276h139" stroke="#c07a45" strokeOpacity="0.45" />
        {/* the collar at the neck */}
        <path d="M84 145h32l4 5-4 5H84l-4-5z" fill="url(#wk-iron)" stroke="#8a5233" strokeWidth="1" />
      </svg>
    </div>
  );
}
