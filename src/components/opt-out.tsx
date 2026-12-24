"use client";

import { useSyncExternalStore } from "react";
import { onOptOutChange, optedOut, setOptOut } from "@/lib/track";
import type { PrivacyText } from "@/lib/privacy";

/** Turns visit statistics off or on for this browser. */
export default function OptOut({ t }: { t: PrivacyText["optOut"] }) {
  const off = useSyncExternalStore(onOptOutChange, optedOut, () => false);
  return (
    <div className="study-optout">
      <p role="status">{off ? t.off : t.on}</p>
      <button type="button" className="action" onClick={() => setOptOut(!off)}>
        {off ? t.turnOn : t.turnOff}
      </button>
    </div>
  );
}
