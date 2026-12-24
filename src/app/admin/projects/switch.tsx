"use client";

// The wrapper of the projects pages, the warrior behind them, and the switch
// between their two styles.
// Switching only changes an attribute here: the page inside isn't rebuilt, so the
// timer, the music and anything being typed carry on.

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { asStyle, STYLE_COOKIE, STYLE_PATH, STYLES, type HallStyle } from "./styles";
import { Warrior } from "./warrior";

const CHANGED = "work-style-changed";
const YEAR = 365 * 24 * 60 * 60;

const Style = createContext<HallStyle>("sand");
export const useHallStyle = () => useContext(Style);

const saidByCookie = () =>
  asStyle(
    document.cookie
      .split("; ")
      .find((c) => c.startsWith(`${STYLE_COOKIE}=`))
      ?.slice(STYLE_COOKIE.length + 1),
  );

/** Only set when the browser wouldn't keep the cookie: the switch still works until a reload. */
let unsaved: HallStyle | null = null;
const chosen = () => unsaved ?? saidByCookie();

function choose(style: HallStyle) {
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${STYLE_COOKIE}=${style}; path=${STYLE_PATH}; max-age=${YEAR}; samesite=lax${secure}`;
  unsaved = saidByCookie() === style ? null : style;
  window.dispatchEvent(new Event(CHANGED));
}

/** Also looks again when the tab comes back: another one may have switched. */
function watch(notify: () => void) {
  window.addEventListener(CHANGED, notify);
  document.addEventListener("visibilitychange", notify);
  return () => {
    window.removeEventListener(CHANGED, notify);
    document.removeEventListener("visibilitychange", notify);
  };
}

/** `saved` is the cookie as the server read it, so the first paint is already right. */
export function StyledHall({ saved, fonts, children }: { saved: HallStyle; fonts: string; children: ReactNode }) {
  const style = useSyncExternalStore(watch, chosen, () => saved);
  return (
    <Style value={style}>
      <div className={`wk-hall ${fonts}`} data-style={style}>
        <Warrior style={style} />
        <div className="wk-switch" role="group" aria-label="Style">
          {STYLES.map(({ id, name }) => (
            <button key={id} type="button" aria-pressed={style === id} onClick={() => choose(id)}>
              {name}
            </button>
          ))}
        </div>
        {children}
      </div>
    </Style>
  );
}
