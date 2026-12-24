"use client";

// A panel with tabs: one thing at a time. Every section stays mounted,
// so a half-written note or devis field is still there after looking elsewhere.

import { useState, type ReactNode } from "react";

export function SideTabs({
  label,
  tabs,
}: {
  label: string;
  tabs: { id: string; label: string; content: ReactNode }[];
}) {
  const [chosen, setChosen] = useState(tabs[0].id);
  return (
    <section className="adm-panel wk-pane wk-side" aria-label={label}>
      <div className="wk-tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`wk-tab-${t.id}`}
            aria-controls={`wk-panel-${t.id}`}
            aria-selected={chosen === t.id}
            tabIndex={chosen === t.id ? 0 : -1}
            onClick={() => setChosen(t.id)}
            onKeyDown={(e) => {
              const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!by) return;
              e.preventDefault();
              const next = tabs[(tabs.indexOf(t) + by + tabs.length) % tabs.length].id;
              setChosen(next);
              document.getElementById(`wk-tab-${next}`)?.focus();
            }}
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
