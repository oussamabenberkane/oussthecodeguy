"use client";

// The jobs and studies on one time axis (see "the career map" in
// portfolio2.css). One job is always open: on wide screens on the stage under
// the map, on phones in place in the list, where it can also be closed.

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

const PHONE = "(max-width: 900px)";

/** Start and end in percent of the axis, and the line of the map it stands on. */
export type Place = { start: number; end: number; lane: number };
type Job = Place & {
  company: string;
  role: string;
  period: string;
  minor: boolean; // a short one: a thin bar with its name beside it
  now: boolean; // still going on: it runs past today and ends in a point
};
type Degree = Place & { degree: string; institution: string; period: string };
type Year = { year: number; at: number };

const vars = (values: Record<string, number>) => values as CSSProperties;

export default function CareerMap({
  title,
  jobs,
  education,
  degrees,
  years,
  today,
  lanes,
  jobLanes,
  rtl,
  children,
}: {
  title: string;
  jobs: Job[]; // newest first
  education: string;
  degrees: Degree[];
  years: Year[];
  today: { label: string; at: number };
  lanes: number;
  jobLanes: number; // the lines before the studies
  rtl: boolean;
  children: ReactNode[]; // the details of each job, in the same order
}) {
  const id = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const held = useRef<{ el: HTMLElement; top: number } | null>(null);
  const [at, setAt] = useState(0);
  const [shut, setShut] = useState(false); // on a phone, the open job was closed
  const [used, setUsed] = useState(false);

  const show = (i: number) => {
    const el = buttons.current[i];
    const phone = window.matchMedia(PHONE).matches;
    if (phone && el) held.current = { el, top: el.getBoundingClientRect().top };
    setShut(phone && i === at && !shut);
    setAt(i);
    setUsed(true);
  };

  // Closing a long job above the one just tapped must not carry it away.
  useLayoutEffect(() => {
    if (!held.current) return;
    const { el, top } = held.current;
    held.current = null;
    window.scrollBy({ top: el.getBoundingClientRect().top - top, behavior: "instant" });
  }, [at, shut]);

  // Left is earlier, or later in Arabic. Jobs are newest first.
  const onKeyDown = (event: KeyboardEvent, i: number) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key) || window.matchMedia(PHONE).matches) return;
    event.preventDefault();
    const next = i + ((event.key === "ArrowLeft") === rtl ? -1 : 1);
    if (!jobs[next]) return;
    show(next);
    buttons.current[next]?.focus();
  };

  // Line 1 of the grid is the heading's on medium screens.
  const place = (x: Place, i: number) =>
    vars({ "--s": x.start, "--e": x.end, "--row": x.lane + 2, "--i": jobs.length + degrees.length - 1 - i });

  return (
    <div
      className="xp"
      data-reveal
      data-shut={shut || undefined}
      data-used={used || undefined}
      style={vars({ "--axis": lanes + 2, "--job-lanes": jobLanes })}
    >
      <h1>{title}</h1>
      <ol>
        {jobs.map((job, i) => (
          <li
            className="xp-job"
            key={job.company + job.period}
            data-at={i === at || undefined}
            data-minor={job.minor || undefined}
            data-now={job.now || undefined}
            data-late={job.start > 60 || undefined}
            style={place(job, i)}
          >
            <h2>
              <button
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                type="button"
                id={`${id}-job-${i}`}
                aria-expanded={i === at && !shut}
                aria-controls={`${id}-panel-${i}`}
                onClick={() => show(i)}
                onKeyDown={(event) => onKeyDown(event, i)}
              >
                <bdi className="xp-name">{job.company}</bdi> <span className="xp-post">{job.role}</span>{" "}
                <span className="xp-period">{job.period}</span>
                <span className="xp-sign" aria-hidden="true" />
                <span className="xp-bar" aria-hidden="true" />
              </button>
            </h2>
            <div className="xp-panel" id={`${id}-panel-${i}`} role="group" aria-labelledby={`${id}-job-${i}`}>
              {children[i]}
            </div>
          </li>
        ))}
      </ol>
      <h2 className="xp-edu">{education}</h2>
      {degrees.map((d, i) => (
        <div className="xp-study" key={d.degree} style={place(d, jobs.length + i)}>
          <p>
            <strong>{d.degree}</strong> <span className="xp-school">{d.institution}</span>{" "}
            <span className="xp-period">{d.period}</span>
          </p>
          <span className="xp-bar" aria-hidden="true" />
        </div>
      ))}
      <div className="xp-axis" aria-hidden="true">
        {years.map(({ year, at: from }) => (
          <span key={year} style={vars({ "--s": from })}>
            {year}
          </span>
        ))}
        <span className="xp-today" style={vars({ "--s": today.at })}>
          {today.label}
        </span>
        {jobs[at] && <i style={vars({ "--s": jobs[at].start, "--e": jobs[at].end })} />}
      </div>
    </div>
  );
}
