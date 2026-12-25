"use client";

// The time where the owner lives. Pages are cached, so only the browser knows
// it: the line stays blank until then and keeps its height.

import { useSyncExternalStore } from "react";

const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Africa/Algiers",
});

function everySecond(update: () => void) {
  const timer = setInterval(update, 1000);
  return () => clearInterval(timer);
}

/** `text` holds "{time}" where the clock goes. */
export default function BejaiaTime({ text }: { text: string }) {
  const time = useSyncExternalStore(
    everySecond,
    () => clock.format(new Date()),
    () => "",
  );
  return <p className="foot-time">{time ? text.replace("{time}", time) : "\u00a0"}</p>;
}
