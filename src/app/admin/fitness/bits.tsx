"use client";

// Small pieces the fitness tabs share.

import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { FEELS, type Fitness } from "@/lib/fitness";
import type { Move, Stance } from "./player";
import type { Tab } from "./tabs";

export interface App {
  data: Fitness;
  /**
   * Sends a change, shows it at once and loads the page's data again. Gives the
   * server's answer, or null when it said no; the reason is then on the screen.
   */
  act: (
    path: string,
    method: "POST" | "PUT" | "DELETE",
    body?: object | null,
    show?: (data: Fitness) => Fitness,
  ) => Promise<Record<string, unknown> | null>;
  open: (tab: Tab) => void;
  play: (move: Move) => void;
  /** Overrides the player's stance until it is given null. */
  strike: (stance: Stance | null) => void;
}
export const AppContext = createContext<App | null>(null);
export const useApp = () => useContext(AppContext)!;

/** A number that is typed, not stepped: loads, heights, seconds. */
export function NumberField({
  value, onChange, label, unit, placeholder, wide,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  unit?: string;
  placeholder?: string;
  wide?: boolean;
}) {
  return (
    <span className="fit-num" data-wide={wide || undefined}>
      <input
        inputMode="decimal"
        autoComplete="off"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onFocus={(e) => e.target.select()}
        // A comma is what many keyboards offer for the decimal point.
        onChange={(e) => onChange(e.target.value.replace(",", ".").replace(/[^\d.]/g, "").slice(0, 6))}
      />
      {unit && <small>{unit}</small>}
    </span>
  );
}

/** − 12 + */
export function Stepper({ value, onChange, label, max = 99 }: { value: number; onChange: (n: number) => void; label: string; max?: number }) {
  const id = useId();
  const set = (n: number) => onChange(Math.min(max, Math.max(0, n)));
  return (
    <div className="fit-step">
      <label htmlFor={id}>{label}</label>
      <div>
        <button type="button" aria-label={`One less: ${label}`} disabled={value <= 0} onClick={() => set(value - 1)}>
          −
        </button>
        <input id={id} inputMode="numeric" value={value} onFocus={(e) => e.target.select()} onChange={(e) => set(Number(e.target.value.replace(/\D/g, "")))} />
        <button type="button" aria-label={`One more: ${label}`} disabled={value >= max} onClick={() => set(value + 1)}>
          +
        </button>
      </div>
    </div>
  );
}

export function Feel({ value, onChange }: { value: number | null; onChange: (n: number) => void }) {
  return (
    <div className="fit-seg" role="group" aria-label="How it felt">
      {FEELS.map((word, i) => (
        <button key={word} type="button" aria-pressed={value === i + 1} onClick={() => onChange(i + 1)}>
          {word}
        </button>
      ))}
    </div>
  );
}

/** Asks once more in place before doing something that can't be undone. */
export function Remove({ label, onRemove }: { label: string; onRemove: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <button
      type="button"
      className="fit-link"
      aria-label={sure ? `Confirm: ${label}` : label}
      onBlur={() => setSure(false)}
      onClick={() => (sure ? onRemove() : setSure(true))}
    >
      {sure ? "Delete for good?" : "Delete"}
    </button>
  );
}

export function Block({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="fit-block">
      <header>
        <h3>{title}</h3>
        {note && <span>{note}</span>}
      </header>
      {children}
    </section>
  );
}

const DATE = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
export const longDay = (day: string) => DATE.format(new Date(`${day}T00:00:00Z`));
const SHORT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const shortDay = (day: string) => SHORT.format(new Date(`${day}T00:00:00Z`));
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** 82.5 stays 82.5, 80.0 becomes 80. */
export const plain = (n: number, digits = 1) => String(Number(n.toFixed(digits)));

/** One measure over time. The figure for a day shows on hover, touch or with the arrows. */
export function LineChart({ points, unit, label, digits = 1 }: { points: { day: string; value: number }[]; unit: string; label: string; digits?: number }) {
  const [at, setAt] = useState<number | null>(null);
  if (points.length < 2) return null;
  const W = 320, H = 96, X = 8, Y = 12;
  const time = points.map((p) => Date.parse(p.day));
  const low = Math.min(...points.map((p) => p.value)), high = Math.max(...points.map((p) => p.value));
  const spread = high - low || 1, long = time[time.length - 1] - time[0] || 1;
  const x = (i: number) => X + ((time[i] - time[0]) / long) * (W - X * 2);
  const y = (v: number) => H - Y - ((v - low) / spread) * (H - Y * 2);
  const shown = at ?? points.length - 1;
  const p = points[shown];
  const say = (q: { day: string; value: number }) => `${plain(q.value, digits)} ${unit}, ${shortDay(q.day)}`;
  return (
    <figure className="fit-line">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={points.length - 1}
        aria-valuenow={shown}
        aria-valuetext={say(p)}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          const to = ((e.clientX - box.left) / box.width) * W;
          setAt(points.reduce((best, _, i) => (Math.abs(x(i) - to) < Math.abs(x(best) - to) ? i : best), 0));
        }}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
          if (!step) return;
          e.preventDefault();
          setAt(Math.min(points.length - 1, Math.max(0, shown + step)));
        }}
      >
        <line className="fit-line-base" x1={X} x2={W - X} y1={H - 2} y2={H - 2} />
        <polyline points={points.map((q, i) => `${x(i)},${y(q.value)}`).join(" ")} />
        {at !== null && <line className="fit-line-at" x1={x(shown)} x2={x(shown)} y1={4} y2={H - 2} />}
        <circle cx={x(shown)} cy={y(p.value)} r="5" />
      </svg>
      <figcaption>
        <span>{shortDay(points[0].day)}</span>
        <b>{say(p)}</b>
        <span>{shortDay(points[points.length - 1].day)}</span>
      </figcaption>
    </figure>
  );
}
