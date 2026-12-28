"use client";

// The projects as a row of small tabs: one click opens another, one more starts
// its timer, and the number keys do the same as the first click.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Pending } from "../pending";
import { SheetHead } from "../phone";
import { NewProject } from "./controls";
import { useShortcuts } from "./keys";
import { useTimer } from "./timer";

export interface SwitchProject {
  id: string;
  slug: string;
  name: string;
  next_id: string | null;
}

export function Switcher({
  projects,
  others,
  current,
  running,
  portfolio,
}: {
  /** The active projects, plus the one on screen. */
  projects: SwitchProject[];
  /** On hold and done. */
  others: { id: string; slug: string; name: string; status: string }[];
  /** The id of the project on screen, or another page of the workspace. */
  current: string;
  /** The projects whose timer is on. */
  running: string[];
  portfolio: { slug: string; title: string }[];
}) {
  const router = useRouter();
  const { busy, error, start } = useTimer();

  // On a narrow screen the row scrolls: the project on screen starts in view.
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const list = row.current;
    const chip = list?.querySelector<HTMLElement>("[data-current]");
    // On a phone the whole row scrolls, "+ New" included.
    for (const box of [list, list?.closest<HTMLElement>(".wk-switcher")])
      if (box && chip) box.scrollLeft += chip.getBoundingClientRect().left - box.getBoundingClientRect().left - 2;
  }, [current]);

  useShortcuts((e) => {
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    // By the key's place, as AZERTY keyboards only type figures with Shift.
    const found = digit && (!e.shiftKey || e.key === digit[1]) ? projects[Number(digit[1]) - 1] : undefined;
    if (!found) return false;
    if (found.id !== current) router.push(`/admin/projects/${found.slug}`);
    return true;
  });

  return (
    <div className="wk-switcher">
      <nav aria-label="Projects">
        <ul ref={row}>
          {projects.map((p, i) => (
            <li key={p.id} data-current={p.id === current || undefined} data-on={running.includes(p.id) || undefined}>
              <Link href={`/admin/projects/${p.slug}`} aria-current={p.id === current ? "page" : undefined}>
                {i < 9 && <kbd aria-hidden="true">{i + 1}</kbd>}
                <span>{p.name}</span>
                <Pending />
              </Link>
              {running.includes(p.id) ? (
                <span className="wk-dot" title="Timer on">
                  <span className="adm-sr">Timer on</span>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Start the timer on ${p.name}`}
                  title={`Start the timer on ${p.name}`}
                  onClick={async () => {
                    if ((await start(p.id, p.next_id)) && p.id !== current) router.push(`/admin/projects/${p.slug}`);
                  }}
                >
                  <svg viewBox="0 0 12 12" aria-hidden="true">
                    <path d="M3 1.5 10.5 6 3 10.5z" />
                  </svg>
                </button>
              )}
            </li>
          ))}
        </ul>
      </nav>
      <button type="button" className="wk-tab-btn" popoverTarget="wk-new" aria-label="New project" title="New project">
        + New
      </button>
      {others.length > 0 && (
        <button type="button" className="wk-tab-btn" popoverTarget="wk-others" title="On hold and done">
          Others ({others.length})
        </button>
      )}
      {error && (
        <p className="adm-msg" role="alert" data-bad="">
          {error}
        </p>
      )}
      <div id="wk-new" popover="auto" className="adm-sheet wk-pop adm-panel">
        <SheetHead title="New project" target="wk-new" />
        <header>
          <h3>New project</h3>
        </header>
        <NewProject portfolio={portfolio} onDone={() => document.getElementById("wk-new")?.hidePopover()} />
      </div>
      {others.length > 0 && (
        <div id="wk-others" popover="auto" className="adm-sheet wk-pop adm-panel">
          <SheetHead title="On hold and done" target="wk-others" />
          <header>
            <h3>On hold and done</h3>
          </header>
          <ul className="wk-repo">
            {others.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/projects/${p.slug}`} onClick={() => document.getElementById("wk-others")?.hidePopover()}>
                  {p.name}
                </Link>
                <small>{p.status}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
