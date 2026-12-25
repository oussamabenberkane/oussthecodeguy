"use client";

// What a phone gets and a desktop doesn't (phone.css): forms as full-screen sheets,
// spare actions behind "⋯", and long pages cut into tabs. From 781px up all of these
// disappear and their contents simply stand in the page, so each is written once.
// Sheets and menus are popovers: Escape, the phone's Back and a tap beside them close them.

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

const PHONE = "(max-width: 780px)";

export const onPhone = () => window.matchMedia(PHONE).matches;

function watchWidth(notify: () => void) {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}
export const usePhone = () => useSyncExternalStore(watchWidth, onPhone, () => false);

/** Closes the sheet a form is in. On a desktop there is none, or it stays as it was. */
export function closeSheet(inside: Element | null | undefined) {
  if (onPhone()) inside?.closest<HTMLElement>("[popover]")?.hidePopover();
}

/**
 * Keeps --seen and --seen-top at the part of the screen the keyboard leaves free, so
 * a sheet's main button stays above it. Rendered once, by the layout.
 */
export function PhoneRoom() {
  useEffect(() => {
    const root = document.documentElement;
    const view = window.visualViewport;
    const measure = () => {
      if (!view || view.scale > 1.01) return; // zoomed in: that isn't the keyboard
      root.style.setProperty("--seen", `${view.height}px`);
      root.style.setProperty("--seen-top", `${view.offsetTop}px`);
    };
    // A phone turned on its side can become wide enough for the desktop's page.
    const query = window.matchMedia(PHONE);
    const widened = () => {
      if (!query.matches)
        document.querySelectorAll<HTMLElement>(":is(.adm-sheet, .adm-more):popover-open").forEach((p) => p.hidePopover());
    };
    measure();
    view?.addEventListener("resize", measure);
    view?.addEventListener("scroll", measure);
    query.addEventListener("change", widened);
    return () => {
      view?.removeEventListener("resize", measure);
      view?.removeEventListener("scroll", measure);
      query.removeEventListener("change", widened);
    };
  }, []);
  return null;
}

/** The bar on top of a sheet. `target` is the id of the popover it closes. */
export function SheetHead({ title, target }: { title: string; target: string }) {
  return (
    <div className="adm-sheet-head adm-phone">
      <strong>{title}</strong>
      <button type="button" className="adm-icon" popoverTarget={target} popoverTargetAction="hide" aria-label="Close">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
    </div>
  );
}

/** A form that stands in the page on a desktop and opens from a button on a phone. */
export function Sheet({
  title,
  label = title,
  start = false,
  children,
}: {
  title: string;
  /** The button's words, when they differ from the title. */
  label?: string;
  /** Opens by itself: the page was asked for this form. */
  start?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (start && onPhone()) sheet.current?.showPopover();
  }, [start]);
  return (
    <>
      <button type="button" className="adm-btn adm-phone adm-open-sheet" data-primary="" popoverTarget={id}>
        {label}
      </button>
      <div ref={sheet} id={id} popover="auto" className="adm-sheet">
        <SheetHead title={title} target={id} />
        {children}
      </div>
    </>
  );
}

/** Spare actions: in a row on a desktop, behind "⋯" on a phone. */
export function More({ label, title = label, children }: { label: string; title?: string; children: ReactNode }) {
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  return (
    <>
      <button type="button" className="adm-btn adm-phone adm-dots" popoverTarget={id} aria-label={label}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h.01M12 12h.01M19 12h.01" />
        </svg>
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        className="adm-more"
        onClick={(e) => {
          // Removing something asks first, in the same place.
          const pressed = e.target instanceof Element ? e.target.closest("button, a") : null;
          if (pressed && !pressed.closest("[data-stay]") && menu.current?.matches(":popover-open")) menu.current.hidePopover();
        }}
      >
        <strong className="adm-phone">{title}</strong>
        {children}
      </div>
    </>
  );
}

function watchHash(notify: () => void) {
  window.addEventListener("hashchange", notify);
  window.addEventListener("popstate", notify);
  return () => {
    window.removeEventListener("hashchange", notify);
    window.removeEventListener("popstate", notify);
  };
}

/** A long page: one part at a time on a phone, all of them below each other on a desktop. */
export function Views({
  label,
  views,
}: {
  label: string;
  views: { id: string; label: string; content: ReactNode }[];
}) {
  // The address remembers the tab, so coming back from a visitor returns to it.
  const hash = useSyncExternalStore(watchHash, () => window.location.hash.slice(1), () => "");
  const [chosen, choose] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const known = (id: string | null) => views.some((v) => v.id === id);
  const at = known(chosen) ? chosen : known(hash) ? hash : views[0].id;

  // Another range of dates is another address: the tab moves along.
  useEffect(() => {
    if (chosen && window.location.hash !== `#${chosen}`) window.history.replaceState(null, "", `#${chosen}`);
  });

  return (
    <div className="adm-views" ref={root}>
      <nav className="adm-view-tabs adm-phone" aria-label={label}>
        {views.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-current={v.id === at || undefined}
            onClick={(e) => {
              choose(v.id);
              e.currentTarget.scrollIntoView({ block: "nearest", inline: "center" });
              // Far down a long tab, the next one starts from its top.
              const top = root.current?.getBoundingClientRect().top ?? 0;
              if (top < 56) window.scrollBy(0, top - 56);
            }}
          >
            {v.label}
          </button>
        ))}
      </nav>
      {views.map((v) => (
        <div key={v.id} className="adm-view" data-off={v.id !== at || undefined}>
          {v.content}
        </div>
      ))}
    </div>
  );
}
