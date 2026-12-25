"use client";

// The admin's sidebar (sidebar.css). On a phone it is one row: a menu button, the
// page's name and the running timer; the sections are in a drawer. The drawer is a
// popover, so it opens before this script loads, and Escape or a tap beside it
// closes it. From 781px up the drawer's content is simply the sidebar, which folds
// to a rail of icons and stays the way it was left.

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type SyntheticEvent } from "react";
import { isMini, SIDE_COOKIE, SIDE_PATH } from "./side-cookie";

const CHANGED = "admin-side-changed";
const YEAR = 365 * 24 * 60 * 60;
const DESKTOP = "(min-width: 781px)";
const MENU = "adm-menu";

const saidByCookie = () =>
  isMini(
    document.cookie
      .split("; ")
      .find((c) => c.startsWith(`${SIDE_COOKIE}=`))
      ?.slice(SIDE_COOKIE.length + 1),
  );

/** Only set when the browser wouldn't keep the cookie: folding still works until a reload. */
let unsaved: boolean | null = null;
const folded = () => unsaved ?? saidByCookie();

function fold(mini: boolean) {
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${SIDE_COOKIE}=${mini ? "mini" : "open"}; path=${SIDE_PATH}; max-age=${YEAR}; samesite=lax${secure}`;
  unsaved = saidByCookie() === mini ? null : mini;
  window.dispatchEvent(new Event(CHANGED));
}

/** Also looks again when the tab comes back: another one may have folded it. */
function watch(notify: () => void) {
  window.addEventListener(CHANGED, notify);
  document.addEventListener("visibilitychange", notify);
  return () => {
    window.removeEventListener(CHANGED, notify);
    document.removeEventListener("visibilitychange", notify);
  };
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function Sidebar({
  saved,
  title,
  unseen,
  timer,
  children,
}: {
  /** The cookie as the server read it, so the first paint is already right. */
  saved: boolean;
  title: string;
  /** New items over all sections, for the dot on the phone's menu button. */
  unseen: number;
  timer: ReactNode;
  children: ReactNode;
}) {
  const mini = useSyncExternalStore(watch, folded, () => saved);
  const menu = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ text: string; top: number } | null>(null);

  // A phone turned on its side can become wide enough for the real sidebar.
  useEffect(() => {
    const wide = window.matchMedia(DESKTOP);
    const close = () => menu.current?.hidePopover();
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  // In the rail, an icon's name shows beside it. It can't be drawn by the link
  // itself: the list of sections scrolls on a short screen and would cut it off.
  const point = (e: SyntheticEvent) => {
    const on = mini && e.target instanceof Element ? e.target.closest<HTMLElement>("[data-tip]") : null;
    if (!on || !window.matchMedia(DESKTOP).matches) return setTip(null);
    const box = on.getBoundingClientRect();
    setTip({ text: on.dataset.tip!, top: box.top + box.height / 2 });
  };
  const label = mini ? "Expand sidebar" : "Collapse sidebar";

  return (
    <aside
      className="adm-side"
      data-mini={mini || undefined}
      onPointerOver={point}
      onPointerLeave={() => setTip(null)}
      onFocus={point}
      onBlur={() => setTip(null)}
      onScrollCapture={() => setTip(null)}
    >
      <div className="adm-bar">
        <button
          type="button"
          className="adm-icon"
          popoverTarget={MENU}
          aria-label={unseen > 0 ? `Menu, ${unseen} new` : "Menu"}
          data-new={unseen > 0 || undefined}
        >
          <Icon d="M4 7h16M4 12h16M4 17h16" />
        </button>
        <span className="adm-bar-title">{title}</span>
      </div>

      <div
        ref={menu}
        id={MENU}
        popover="auto"
        className="adm-menu"
        onClick={(e) => {
          // Another page closes the drawer by arriving, so its link can pulse until
          // then. These links stay on this page.
          const link = e.target instanceof Element ? e.target.closest("a") : null;
          if (link && (link.target || link.ariaCurrent)) menu.current?.hidePopover();
        }}
        onBlur={(e) => {
          // Tabbing past the end must not land on the page behind the drawer.
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) menu.current?.hidePopover();
        }}
      >
        <div className="adm-brand">
          <div>
            <Link href="/admin" className="adm-mark" dir="ltr" aria-label="Admin home">
              O<i>uss</i>
              <span>.</span>
            </Link>
            <small>Site admin</small>
          </div>
          <button
            type="button"
            className="adm-icon adm-close"
            popoverTarget={MENU}
            popoverTargetAction="hide"
            aria-label="Close menu"
          >
            <Icon d="M6 6l12 12M18 6 6 18" />
          </button>
          <button
            type="button"
            className="adm-icon adm-fold"
            aria-label={label}
            data-tip={label}
            title={mini ? undefined : label}
            onClick={() => {
              setTip(null);
              fold(!mini);
            }}
          >
            <Icon d={mini ? "M4 5h16v14H4zM9 5v14M13 9.500l2.500 2.500-2.500 2.500" : "M4 5h16v14H4zM9 5v14M15.500 9.500 13 12l2.500 2.500"} />
          </button>
        </div>
        {children}
      </div>

      {timer}

      {mini && tip && (
        <span className="adm-tip" style={{ top: tip.top }} aria-hidden="true">
          {tip.text}
        </span>
      )}
    </aside>
  );
}
