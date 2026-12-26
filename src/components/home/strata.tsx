"use client";

// Experience and education as layers of rock (see "journey: the layers" in
// portfolio2.css). Today is the surface: under it each job is a layer, thicker
// the longer it lasted, and the degrees are the bedrock. A press opens a layer in
// place and leaves the others as they are. strata-stage.tsx draws the rock.

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import StrataStage from "./strata-stage";

const PHONE = "(max-width: 900px)";
const NAV = 84; // px: the navbar and some air

export type Layer = {
  name: string;
  role: string;
  period: string;
  months: number;
  rock: string; // "#rrggbb"
  minor?: boolean; // an earlier job: smaller type
  fossil?: boolean; // an ammonite in the free part of its row
  open?: boolean; // from the start
  detail?: ReactNode; // without it the layer is only there to read
};

export default function Strata({
  title,
  education,
  jobs,
  degrees,
}: {
  title: string;
  education: string;
  jobs: Layer[]; // newest first, like the degrees
  degrees: Layer[];
}) {
  return (
    <>
      <StrataStage />
      <div className="band-in">
        <h2 className="st-title">{title}</h2>
        <ol>
          {jobs.map((job) => (
            <Bed key={job.name + job.period} layer={job} heading="h3" />
          ))}
        </ol>
        <h3 className="st-education">{education}</h3>
        <ol className="st-bedrock">
          {degrees.map((degree) => (
            <Bed key={degree.name} layer={degree} heading="h4" />
          ))}
        </ol>
      </div>
    </>
  );
}

function Bed({ layer, heading: Heading }: { layer: Layer; heading: "h3" | "h4" }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(!!layer.open);
  const [pressed, setPressed] = useState(false); // only a press moves the rock, never the first render

  // Bring what just opened into view, but never push its name off the screen.
  useLayoutEffect(() => {
    if (!pressed || !open || !button.current || !panel.current) return;
    if (window.matchMedia(PHONE).matches) return;
    const row = button.current.getBoundingClientRect();
    const below = row.bottom + panel.current.firstElementChild!.scrollHeight + 24 - window.innerHeight;
    const by = Math.min(below, row.top - NAV);
    if (by > 0) window.scrollBy({ top: by });
  }, [open, pressed]);

  const row = (
    <>
      <bdi className="st-name">{layer.name}</bdi> <span className="st-role">{layer.role}</span>{" "}
      <span className="st-when">{layer.period}</span>
    </>
  );
  return (
    <li
      className="st-bed"
      data-rock={layer.rock}
      data-open={open || undefined}
      data-pressed={pressed || undefined}
      data-minor={layer.minor || undefined}
      data-fossil={layer.fossil || undefined}
      style={{ "--rock": layer.rock, "--thick": Math.sqrt(layer.months).toFixed(2) } as CSSProperties}
    >
      <Heading>
        {layer.detail ? (
          <button
            ref={button}
            type="button"
            className="st-row"
            id={`${id}-row`}
            aria-expanded={open}
            aria-controls={`${id}-panel`}
            onClick={() => {
              setPressed(true);
              setOpen(!open);
            }}
          >
            {row}
            <span className="st-sign" aria-hidden="true" />
          </button>
        ) : (
          <span className="st-row">{row}</span>
        )}
      </Heading>
      {layer.detail && (
        <div className="st-panel" ref={panel} id={`${id}-panel`} role="group" aria-labelledby={`${id}-row`}>
          <div>{layer.detail}</div>
        </div>
      )}
    </li>
  );
}
