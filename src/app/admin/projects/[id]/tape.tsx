// Today's hours on one strip, at the top of the desk's Time tab.

import { hours } from "@/lib/work";

export interface TapePart {
  id: string;
  from: number;
  to: number;
  here: boolean;
  label: string;
}

/** Today from midnight to midnight, one block per session. */
export function Tape({ parts, now, here, all }: { parts: TapePart[]; now: number; here: number; all: number }) {
  const at = (minute: number) => `${(minute / 1440) * 100}%`;
  return (
    <div className="wk-tape">
      <p>
        {all === 0
          ? "Nothing logged today yet."
          : here === all
            ? `${hours(here)} today.`
            : `${hours(here)} here today, ${hours(all)} in all.`}
      </p>
      <div role="img" aria-label={`Sessions today: ${parts.map((p) => p.label).join("; ") || "none"}`}>
        {parts.map((p) => (
          <i
            key={p.id}
            title={p.label}
            data-here={p.here || undefined}
            style={{ insetInlineStart: at(p.from), width: `max(3px, ${at(Math.max(0, p.to - p.from))})` }}
          />
        ))}
        <b style={{ insetInlineStart: at(now) }} />
      </div>
      <ol aria-hidden="true">
        {[0, 6, 12, 18, 24].map((h) => (
          <li key={h}>{h}:00</li>
        ))}
      </ol>
    </div>
  );
}
