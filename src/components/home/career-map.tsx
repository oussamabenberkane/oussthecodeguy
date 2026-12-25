"use client";

// The jobs and studies as bars on one time axis (see "the career map" in
// portfolio2.css). Wide screens show one open job below the map. Phones show a
// list where each job opens in place, so opening one never moves another.

import { useEffect, useId, useState, type CSSProperties, type ReactNode } from "react";

const PHONE = "(max-width: 800px)";

type Bar = { start: number; end: number }; // percent of the axis
type Job = Bar & { company: string; period: string };
type Degree = Bar & { degree: string; institution: string; period: string };
type Year = { year: number; at: number; short: boolean };

const vars = (values: Record<string, number>) => values as CSSProperties;

export default function CareerMap({
  header,
  jobs,
  education,
  degrees,
  years,
  today,
  children,
}: {
  header: ReactNode;
  jobs: Job[];
  education: string;
  degrees: Degree[];
  years: Year[];
  today: string;
  children: ReactNode[]; // the details of each job, in the same order
}) {
  const id = useId();
  const [open, setOpen] = useState([0]);

  // Several jobs can be open on a phone, only one on a wide screen.
  useEffect(() => {
    const phone = window.matchMedia(PHONE);
    const onChange = () => {
      if (!phone.matches) setOpen((now) => [now.at(-1) ?? 0]);
    };
    phone.addEventListener("change", onChange);
    return () => phone.removeEventListener("change", onChange);
  }, []);

  const press = (i: number) => {
    const phone = window.matchMedia(PHONE).matches;
    setOpen((now) => (!phone ? [i] : now.includes(i) ? now.filter((x) => x !== i) : [...now, i]));
  };

  // Row 1 is the heading's on medium screens; the bars start on row 2.
  const total = jobs.length + degrees.length;
  const place = (bar: Bar, i: number) =>
    vars({ "--s": bar.start, "--e": bar.end, "--row": i + 2, "--i": total - 1 - i });
  const shown = open.at(-1);

  return (
    <div className="xp" data-reveal style={vars({ "--axis-end": total + 3 })}>
      {header}
      <div className="xp-axis" aria-hidden="true">
        {years.map(({ year, at, short }) => (
          <span key={year} data-short={short || undefined} style={vars({ "--s": at })}>
            {year}
          </span>
        ))}
        <span className="xp-today">{today}</span>
      </div>
      {shown !== undefined && (
        <div className="xp-beam" key={shown} aria-hidden="true" style={place(jobs[shown], shown)} />
      )}
      <ol>
        {jobs.map((job, i) => (
          <li className="xp-job" key={job.company + job.period} style={place(job, i)}>
            <h3>
              <button
                type="button"
                id={`${id}-job-${i}`}
                aria-expanded={open.includes(i)}
                aria-controls={`${id}-panel-${i}`}
                onClick={() => press(i)}
              >
                <bdi className="xp-name">{job.company}</bdi>
                <span className="xp-period">{job.period}</span>
                <span className="xp-sign" aria-hidden="true" />
                <span className="xp-bar" aria-hidden="true" />
              </button>
            </h3>
            <div
              className="xp-panel"
              id={`${id}-panel-${i}`}
              role="group"
              aria-labelledby={`${id}-job-${i}`}
              hidden={!open.includes(i)}
            >
              {children[i]}
            </div>
          </li>
        ))}
      </ol>
      <h3 className="xp-edu">{education}</h3>
      {degrees.map((d, i) => (
        <div className="xp-study" key={d.degree} style={place(d, jobs.length + i)}>
          <span className="xp-bar" aria-hidden="true" />
          <p>
            <strong>{d.degree}</strong>
            {d.institution} <span className="xp-period">{d.period}</span>
          </p>
        </div>
      ))}
    </div>
  );
}
