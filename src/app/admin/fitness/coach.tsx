"use client";

// The coach reads the last seven days, says what it thinks and proposes a week.
// The programme only changes when that week is taken.

import { useState } from "react";
import { daysBetween } from "@/lib/work";
import { KINDS, WEEKDAYS, type Item } from "@/lib/fitness";
import { longDay, useApp } from "./bits";

const line = (i: Item) => (i.drill ? i.name : `${i.name} ${i.sets} × ${i.reps}${i.unit === "sec" ? " s" : ""}`);

export function Coach() {
  const { data, act, play, open } = useApp();
  const [busy, setBusy] = useState<"ask" | "take" | null>(null);
  const { review } = data;
  const changes = review?.days.flatMap((d, i) => {
    const now = data.week[i];
    const was = new Set(now.items.map(line)), will = new Set(d.items.map(line));
    const added = [...will].filter((x) => !was.has(x)), gone = [...was].filter((x) => !will.has(x));
    return added.length || gone.length || now.kind !== d.kind || now.title !== d.title ? [{ i, d, added, gone }] : [];
  }) ?? [];
  const old = review ? daysBetween(review.day, data.today) : 0;

  return (
    <>
      <header className="fit-head">
        <h2>Coach</h2>
        <button
          type="button"
          className="fit-btn"
          disabled={busy !== null}
          onClick={async () => {
            setBusy("ask");
            const ok = await act("coach", "POST");
            setBusy(null);
            if (ok) play("pump");
          }}
        >
          {busy === "ask" ? "Reading your log…" : review ? "Review again" : "Review my week"}
        </button>
      </header>

      {review ? (
        <>
          <div className="fit-bubble">
            <p>{review.review}</p>
          </div>
          <p className="fit-note">
            {longDay(review.day)}
            {old > 7 && ". That was a while ago, so ask again before you use it."}
          </p>
          {review.focus.length > 0 && (
            <ul className="fit-focus">
              {review.focus.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
          <h3 className="fit-sub">Next week</h3>
          {review.reason && <p>{review.reason}</p>}
          {changes.length ? (
            <>
              <ul className="fit-changes">
                {changes.map(({ i, d, added, gone }) => (
                  <li key={i}>
                    <b>{WEEKDAYS[i]}</b>
                    <strong>{d.title}</strong>
                    <small>{KINDS[d.kind]}</small>
                    {gone.length > 0 && <p>Out: {gone.join(", ")}</p>}
                    {added.length > 0 && <p>In: {added.join(", ")}</p>}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="fit-btn"
                data-big=""
                disabled={busy !== null}
                onClick={async () => {
                  setBusy("take");
                  const ok = await act("plan", "PUT", { days: review.days });
                  setBusy(null);
                  if (!ok) return;
                  play("dunk");
                  open("week");
                }}
              >
                {busy === "take" ? "Saving…" : "Use this week"}
              </button>
            </>
          ) : (
            <p className="fit-empty">This is the week you already follow.</p>
          )}
        </>
      ) : (
        <p className="fit-empty">
          Your coach reads the last seven days: sessions, how they felt, tests, games and body weight. It then proposes your next week, and nothing changes until you accept it.
        </p>
      )}
      <p className="fit-note">Written by AI. For pain that stays, see a doctor or a physiotherapist.</p>
    </>
  );
}
