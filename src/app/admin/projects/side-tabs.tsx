"use client";

// A panel with tabs: one thing at a time. Every section stays mounted,
// so a half-written note or devis field is still there after looking elsewhere.
// On a phone the pane beside it (.wk-main) is the first tab, so one row of tabs
// holds the whole page and only one part shows. projects/phone.css does the hiding.

import { useState, type ReactNode } from "react";
import { usePhone } from "../phone";

const MAIN = "main";

export function SideTabs({
  label,
  main,
  tabs,
}: {
  label: string;
  /** The name of the pane beside this one, for its tab on a phone. */
  main: string;
  tabs: { id: string; label: string; content: ReactNode }[];
}) {
  const [chosen, setChosen] = useState(tabs[0].id);
  const [beside, setBeside] = useState(true);
  const phone = usePhone();
  const shown = phone && beside ? null : chosen;
  const all = phone ? [MAIN, ...tabs.map((t) => t.id)] : tabs.map((t) => t.id);
  const choose = (id: string) => {
    setBeside(id === MAIN);
    if (id !== MAIN) setChosen(id);
  };
  const step = (e: React.KeyboardEvent, from: string) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const next = all[(all.indexOf(from) + by + all.length) % all.length];
    choose(next);
    document.getElementById(`wk-tab-${next}`)?.focus();
  };
  return (
    <section className="adm-panel wk-pane wk-side" aria-label={label} data-beside={beside || undefined}>
      <div className="wk-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          className="adm-phone"
          id={`wk-tab-${MAIN}`}
          aria-selected={shown === null}
          tabIndex={shown === null ? 0 : -1}
          onClick={() => choose(MAIN)}
          onKeyDown={(e) => step(e, MAIN)}
        >
          {main}
        </button>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`wk-tab-${t.id}`}
            aria-controls={`wk-panel-${t.id}`}
            aria-selected={shown === t.id}
            tabIndex={shown === t.id ? 0 : -1}
            onClick={(e) => {
              choose(t.id);
              if (phone) e.currentTarget.scrollIntoView({ block: "nearest", inline: "center" });
            }}
            onKeyDown={(e) => step(e, t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div
          key={t.id}
          className="wk-scroll"
          role="tabpanel"
          id={`wk-panel-${t.id}`}
          aria-labelledby={`wk-tab-${t.id}`}
          hidden={chosen !== t.id}
        >
          {t.content}
        </div>
      ))}
    </section>
  );
}
