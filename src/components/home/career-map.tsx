"use client";

// The jobs and studies as bars on one time axis (see "the career map" in
// portfolio2.css). A click opens a job: in a pop-up over the map on wide
// screens, in place in the list on phones.

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

const PHONE = "(max-width: 800px)";

type Bar = { start: number; end: number }; // percent of the axis
type Job = Bar & { company: string; period: string };
type Degree = Bar & { degree: string; institution: string; period: string };
type Year = { year: number; at: number };

const vars = (values: Record<string, number>) => values as CSSProperties;

export default function CareerMap({
  header,
  jobs,
  education,
  degrees,
  years,
  today,
  closeLabel,
  rtl,
  children,
}: {
  header: ReactNode;
  jobs: Job[];
  education: string;
  degrees: Degree[];
  years: Year[];
  today: string;
  closeLabel: string;
  rtl: boolean;
  children: ReactNode[]; // the details of each job, in the same order
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<number[]>([]); // in place, on a phone
  const [popped, setPopped] = useState<number | null>(null); // in the pop-up
  const [pointed, setPointed] = useState<number | null>(null);

  const press = (i: number) => {
    if (window.matchMedia(PHONE).matches) {
      setOpen((now) => (now.includes(i) ? now.filter((x) => x !== i) : [...now, i]));
    } else {
      setPopped(i);
      dialog.current?.showModal();
    }
  };

  // Jobs are newest first, so the earlier one comes after.
  const goTo = (i: number) => {
    if (!jobs[i]) return;
    setPopped(i);
    dialog.current?.scrollTo({ top: 0, behavior: "instant" });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (popped === null || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    goTo(popped + ((event.key === "ArrowLeft") === rtl ? -1 : 1));
  };

  // Row 1 is the heading's on medium screens; the bars start on row 2.
  const total = jobs.length + degrees.length;
  const place = (bar: Bar, i: number) =>
    vars({ "--s": bar.start, "--e": bar.end, "--row": i + 2, "--i": total - 1 - i });
  const lit = popped ?? pointed;

  return (
    <>
      <div className="xp" data-reveal style={vars({ "--axis-end": total + 3 })}>
        {header}
        <div className="xp-axis" aria-hidden="true">
          {years.map(({ year, at }) => (
            <span key={year} style={vars({ "--s": at })}>
              {year}
            </span>
          ))}
          <span className="xp-today">{today}</span>
        </div>
        {lit !== null && (
          <div className="xp-beam" key={lit} aria-hidden="true" style={place(jobs[lit], lit)} />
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
                  data-on={popped === i || open.includes(i) || undefined}
                  onClick={() => press(i)}
                  onPointerEnter={() => setPointed(i)}
                  onPointerLeave={() => setPointed(null)}
                  onFocus={() => setPointed(i)}
                  onBlur={() => setPointed(null)}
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
              <span className="xp-school">{d.institution}</span> <span className="xp-period">{d.period}</span>
            </p>
          </div>
        ))}
      </div>
      <dialog
        ref={dialog}
        className="xp-pop"
        aria-labelledby={`${id}-title`}
        onClose={() => setPopped(null)}
        onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
        onKeyDown={onKeyDown}
      >
        {popped !== null && (
          <div className="xp-pop-in">
            <header>
              <h2 id={`${id}-title`}>
                <bdi>{jobs[popped].company}</bdi>
              </h2>
              {[popped + 1, popped - 1].map((i, side) => (
                <button
                  key={side}
                  type="button"
                  aria-label={jobs[i]?.company ?? "–"}
                  title={jobs[i]?.company}
                  aria-disabled={!jobs[i]}
                  onClick={() => goTo(i)}
                >
                  <span aria-hidden="true">{(side === 0) === rtl ? "→" : "←"}</span>
                </button>
              ))}
              <button type="button" aria-label={closeLabel} onClick={() => dialog.current?.close()}>
                <span aria-hidden="true">×</span>
              </button>
            </header>
            <div key={popped}>{children[popped]}</div>
          </div>
        )}
      </dialog>
    </>
  );
}
