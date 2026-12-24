"use client";

// The wrapper of the projects pages and the switch between their two styles.
// Switching only changes an attribute here: the page inside isn't rebuilt, so the
// timer, the music and anything being typed carry on.

import { createContext, useContext, useId, useSyncExternalStore, type ReactNode } from "react";
import { asStyle, STYLE_COOKIE, STYLE_PATH, STYLES, type HallStyle } from "./styles";

const CHANGED = "work-style-changed";
const YEAR = 365 * 24 * 60 * 60;

const Style = createContext<HallStyle>("sand");
export const useHallStyle = () => useContext(Style);

const chosen = () =>
  asStyle(
    document.cookie
      .split("; ")
      .find((c) => c.startsWith(`${STYLE_COOKIE}=`))
      ?.slice(STYLE_COOKIE.length + 1),
  );

function choose(style: HallStyle) {
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${STYLE_COOKIE}=${style}; path=${STYLE_PATH}; max-age=${YEAR}; samesite=lax${secure}`;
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
  const title = useId();
  return (
    <Style value={style}>
      <div className={`wk-hall ${fonts}`} data-style={style}>
        <div className="wk-switch" role="radiogroup" aria-labelledby={title}>
          <span id={title}>Style</span>
          {STYLES.map(({ id, name }) => (
            <label key={id}>
              <input
                type="radio"
                name="wk-style"
                value={id}
                autoComplete="off"
                checked={style === id}
                onChange={() => choose(id)}
              />
              <span>{name}</span>
            </label>
          ))}
        </div>
        {children}
      </div>
    </Style>
  );
}
