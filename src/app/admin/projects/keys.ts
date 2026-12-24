"use client";

// Keyboard shortcuts of the projects desk. They stay out of the way while you
// type, while a popover is open, and when a modifier is held.

import { useEffect, useEffectEvent } from "react";

// Not radios: after picking a timer length, Space should still start.
const TYPING = "input:not([type=radio]), textarea, select, [contenteditable]";

export function useShortcuts(onKey: (e: KeyboardEvent) => boolean) {
  const handle = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest(TYPING) || document.querySelector(":popover-open")) return;
    // Space already presses a button or opens a fold.
    if (e.key === " " && target?.closest("button, summary")) return;
    if (onKey(e)) e.preventDefault();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => handle(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);
}
