// Presentational pieces for the admin — server-renderable, no state.
// All styling lives in admin.css (shared tokens with the public site).

import type { ReactNode } from "react";

// ── formatting helpers ───────────────────────────────────────────────────────

export function fmtDuration(ms: number | null): string {
  if (!ms || ms <= 0) return "—";
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m${s % 60 ? ` ${s % 60}s` : ""}`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

const TZ = process.env.ADMIN_TZ || "Africa/Algiers";

export function fmtWhen(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ,
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16).replace("T", " ");
  }
}

/** Stable YYYY-MM-DD key in the admin timezone, for day-bucketing. */
export function dayKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

// ── structural pieces ────────────────────────────────────────────────────────

/** A titled surface. `bare` drops the surface for content that carries its own. */
export function Panel({
  title,
  note,
  children,
  bare,
  span,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
  bare?: boolean;
  span?: boolean;
}) {
  return (
    <section
      className={bare ? "adm-panel adm-flat" : "adm-panel"}
      style={span ? { gridColumn: "1 / -1" } : undefined}
    >
      <header>
        <h3>{title}</h3>
        {note && <span>{note}</span>}
      </header>
      {children}
    </section>
  );
}

/** A group of panels under one plain-language heading. */
export function Section({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <section className="adm-section">
      <header>
        <h2>{title}</h2>
        {intro && <p>{intro}</p>}
      </header>
      {children}
    </section>
  );
}

/** Empty state: says what is missing and what to do about it. */
export function Empty({ children }: { children: ReactNode }) {
  return <p className="adm-empty">{children}</p>;
}

/** Full-screen notice for setup problems (not configured, no database). */
export function Notice({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <main className="adm-center">
      <div className="adm-card">
        <span className="adm-mark" dir="ltr">
          Ouss<span>.</span>
        </span>
        <h1>{title}</h1>
        {children}
      </div>
    </main>
  );
}

/** How a figure moved against the period before it. Renders nothing without one. */
export function Compare({
  now,
  before,
  format = String,
}: {
  now: number;
  before: number | undefined;
  format?: (n: number) => string;
}) {
  if (before === undefined) return null;
  const same = format(now) === format(before);
  const up = now > before;
  return (
    <small className="adm-compare" data-up={(!same && up) || undefined}>
      {same ? "same as before" : `${up ? "▲ up" : "▼ down"} from ${before ? format(before) : "0"}`}
    </small>
  );
}

// ── charts ───────────────────────────────────────────────────────────────────

/**
 * Daily visits — lime bars over a hairline baseline and two faint guides.
 * The SVG is stretched (preserveAspectRatio="none"), so NO text lives inside
 * it: the peak's label and the date axis are HTML. Every bar carries a native
 * <title> tooltip.
 */
export function DailyBars({ days }: { days: { key: string; count: number }[] }) {
  const n = days.length;
  const max = Math.max(1, ...days.map((d) => d.count));
  const peakIdx = days.findIndex((d) => d.count === max);
  const bw = 100 / n;
  const hasData = days.some((d) => d.count > 0);

  return (
    <div className="adm-bars">
      <div className="adm-bars-peak">
        {hasData && (
          <span style={{ left: `${((peakIdx + 0.5) / n) * 100}%` }}>{max}</span>
        )}
      </div>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Visits per day, peak ${max}`}
      >
        {[0, 33, 66].map((y) => (
          <line
            key={y}
            x1="0"
            x2="100"
            y1={y + 0.5}
            y2={y + 0.5}
            stroke="#ffffff14"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <line
          x1="0"
          x2="100"
          y1="99.5"
          y2="99.5"
          stroke="#ffffff40"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
        {days.map((d, i) => {
          if (d.count === 0) return null;
          const h = Math.max(3, (d.count / max) * 96);
          return (
            <rect key={d.key} x={i * bw + 0.3} y={99 - h} width={bw - 0.6} height={h}>
              <title>{`${d.key} — ${d.count} visit${d.count === 1 ? "" : "s"}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="adm-bars-axis">
        <span>{days[0]?.key.slice(5)}</span>
        <span>{days[Math.floor(n / 2)]?.key.slice(5)}</span>
        <span>{days[n - 1]?.key.slice(5)}</span>
      </div>
    </div>
  );
}

/** Top-N list: label, count, and a proportional bar underneath. */
export function MeterList({
  items,
  total,
  empty = "Nothing recorded in this range yet.",
}: {
  items: { label: string; count: number }[];
  total: number;
  empty?: string;
}) {
  if (items.length === 0) return <Empty>{empty}</Empty>;
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <ul className="adm-meters">
      {items.map((it) => (
        <li
          key={it.label}
          title={`${it.label} — ${it.count} (${Math.round((it.count / Math.max(1, total)) * 100)}%)`}
        >
          <span>{it.label}</span>
          <span>{it.count}</span>
          <span className="track" aria-hidden="true">
            <i style={{ width: `${(it.count / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Conversion funnel — a ribbon that narrows with each stage, drawn as one SVG
 * shape (no text inside, since it stretches) over a row of HTML columns that
 * carry the numbers. The shape is decorative; the list below it is the content.
 */
export function Funnel({
  stages,
}: {
  stages: { label: string; count: number }[];
}) {
  const n = stages.length;
  const total = Math.max(1, stages[0]?.count ?? 0);
  const seg = 500 / n;
  const pad = seg * 0.12;
  const half = (c: number) => (c > 0 ? Math.max(3.5, (c / total) * 46) : 0.8);

  const top: [number, number][] = [[0, 50 - half(stages[0]?.count ?? 0)]];
  const bottom: [number, number][] = [[0, 50 + half(stages[0]?.count ?? 0)]];
  stages.forEach((st, i) => {
    const h = half(st.count);
    for (const x of [i * seg + pad, (i + 1) * seg - pad]) {
      top.push([x, 50 - h]);
      bottom.push([x, 50 + h]);
    }
  });
  const last = half(stages[n - 1]?.count ?? 0);
  top.push([500, 50 - last]);
  bottom.push([500, 50 + last]);
  const points = [...top, ...bottom.reverse()].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

  return (
    <div className="adm-funnel">
      <svg viewBox="0 0 500 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon points={points} />
      </svg>
      <ol style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {stages.map((st, i) => {
          const prev = i > 0 ? stages[i - 1].count : 0;
          const kept = i > 0 && prev > 0 ? Math.round((st.count / prev) * 100) : null;
          return (
            <li key={st.label}>
              <strong className="num">{st.count}</strong>
              <span>{st.label}</span>
              <small>
                {i === 0
                  ? "All visits"
                  : kept === null
                    ? "—"
                    : `${kept}% of the step before`}
              </small>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
