"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

/** The two views of the skills section. The first one is open by default. */
export default function SkillsTabs({ title, names, children }: {
  title: string;
  names: string[];
  children: ReactNode[];
}) {
  const [open, setOpen] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const move = (event: KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? names.length - 1 : (open + 1) % names.length;
    setOpen(next);
    tabs.current[next]?.focus();
  };

  return (
    <>
      <div className="p2-skills-head" data-reveal>
        <h2 className="caption">{title}</h2>
        <div className="p2-tabs" role="tablist" aria-label={title} onKeyDown={move}>
          {names.map((name, i) => (
            <button
              key={name}
              ref={(el) => { tabs.current[i] = el; }}
              type="button"
              role="tab"
              id={`skills-tab-${i}`}
              aria-controls={`skills-panel-${i}`}
              aria-selected={i === open}
              tabIndex={i === open ? 0 : -1}
              onClick={() => setOpen(i)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      {children.map((child, i) => (
        <div
          className="p2-skills-panel"
          key={names[i]}
          role="tabpanel"
          id={`skills-panel-${i}`}
          aria-labelledby={`skills-tab-${i}`}
          tabIndex={0}
          hidden={i !== open}
        >
          {child}
        </div>
      ))}
    </>
  );
}
