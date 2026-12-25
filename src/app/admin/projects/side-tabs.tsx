"use client";

// A panel with tabs: one thing at a time. Every section stays mounted,
// so a half-written note or devis field is still there after looking elsewhere.
// On a phone the pane beside it (.wk-main) is the first tab, so one row of tabs
// holds the whole page and only one part shows. projects/phone.css does the hiding.
// Where `folded` is given, a bigger screen can fold the panel up to its tabs.

import { useState, type ReactNode } from "react";
import { usePhone } from "../phone";
import { SIDE_COOKIE, STYLE_PATH } from "./styles";

const MAIN = "main";
const YEAR = 365 * 24 * 60 * 60;

function remember(folded: boolean) {
  const secure = location.protocol === "https:" ? "; secure" : "";
  const age = folded ? YEAR : 0;
  document.cookie = `${SIDE_COOKIE}=folded; path=${STYLE_PATH}; max-age=${age}; samesite=lax${secure}`;
}

export function SideTabs({
  label,
  main,
  tabs,
  folded,
}: {
  label: string;
  /** The name of the pane beside this one, for its tab on a phone. */
  main: string;
  tabs: { id: string; label: string; content: ReactNode }[];
  /** How the panel was last left. Left out, it can't be folded. */
  folded?: boolean;
}) {
  const [chosen, setChosen] = useState(tabs[0].id);
  const [beside, setBeside] = useState(true);
  const phone = usePhone();
  const [closed, setClosed] = useState(folded ?? false);
  // A phone shows one part at a time already, so nothing folds there.
  const shut = closed && !phone;
  const fold = (next: boolean) => {
    setClosed(next);
    remember(next);
  };
  const shown = phone && beside ? null : chosen;
  const all = phone ? [MAIN, ...tabs.map((t) => t.id)] : tabs.map((t) => t.id);
  const choose = (id: string) => {
    setBeside(id === MAIN);
    if (shut) fold(false);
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
    <section className="adm-panel wk-pane wk-side" aria-label={label} data-beside={beside || undefined} data-folded={shut || undefined}>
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
            aria-selected={!shut && shown === t.id}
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
      {folded !== undefined && (
        <button
          type="button"
          className="wk-fold"
          aria-expanded={!shut}
          aria-label={shut ? "Open the panel" : "Fold the panel up"}
          title={shut ? "Open the panel" : "Fold the panel up"}
          onClick={() => fold(!shut)}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M3 10l5-5 5 5" />
          </svg>
        </button>
      )}
      {tabs.map((t) => (
        <div
          key={t.id}
          className="wk-scroll"
          role="tabpanel"
          id={`wk-panel-${t.id}`}
          aria-labelledby={`wk-tab-${t.id}`}
          hidden={shut || chosen !== t.id}
        >
          {t.content}
        </div>
      ))}
    </section>
  );
}
