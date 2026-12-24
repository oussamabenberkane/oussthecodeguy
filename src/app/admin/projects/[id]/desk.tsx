"use client";

// The focus desk: the clock, the task it is on, and today's hours on one strip.

import { useState } from "react";
import { clock, hours, ROUNDS, type ActiveTimer, type Task } from "@/lib/work";
import { send } from "../../client";
import { useRefresh } from "../../outreach/controls";
import { useShortcuts } from "../keys";
import { Clock, face, timerKey, useStored, useTimer } from "../timer";
import { Hourglass } from "./hourglass";

export interface TapePart {
  id: string;
  from: number;
  to: number;
  here: boolean;
  label: string;
}

/** Today from midnight to midnight, one block per session. */
function Tape({ parts, now, here, all }: { parts: TapePart[]; now: number; here: number; all: number }) {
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

/** Asked once, right after a session ends: the note that opens the next one. */
function LeftOff({ id, seconds }: { id: string; seconds: number }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, dismiss] = useStored("work-note-skipped");
  const { refresh } = useRefresh();
  return (
    <form
      className="wk-left-off"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const res = await send("/api/admin/work/entries", "PATCH", { id, note });
        setBusy(false);
        if (!res.ok) return setError(res.error);
        refresh();
      }}
    >
      <label htmlFor="left-off">{hours(seconds)} saved. Where did you leave off?</label>
      <textarea
        id="left-off"
        className="adm-input"
        rows={2}
        maxLength={1000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Emails send, but the French one has the wrong link"
      />
      <span>
        <button type="submit" className="adm-btn" disabled={busy || !note.trim()}>
          {busy ? "Saving…" : "Save note"}
        </button>
        <button type="button" className="adm-btn" data-quiet="" onClick={() => dismiss(id)}>
          Skip
        </button>
      </span>
      {error && (
        <p className="adm-msg" role="alert" data-bad="">
          {error}
        </p>
      )}
    </form>
  );
}

export function Desk({
  project,
  active,
  tasks,
  last,
  justEnded,
  tape,
}: {
  project: string;
  active: ActiveTimer | null;
  tasks: Task[];
  /** The note left at the end of the latest session that has one. */
  last: { note: string; when: string } | null;
  justEnded: { id: string; seconds: number } | null;
  tape: { parts: TapePart[]; now: number; here: number; all: number };
}) {
  const { busy, error, run, start } = useTimer();
  const [mode, setMode] = useStored("work-mode");
  const [skipped] = useStored("work-note-skipped");
  const [chosen, setChosen] = useState<string | null>(null);
  const here = active?.project_id === project ? active : null;
  const open = tasks.filter((t) => !t.done || t.id === here?.task_id);
  const round = ROUNDS.find((r) => String(r.work) === mode);
  const task = here ? here.task_id : open.some((t) => t.id === chosen) ? chosen : chosen === "" ? null : (open[0]?.id ?? null);
  const toggle = () =>
    void (here ? run({ action: here.paused ? "resume" : "pause", id: here.id }) : start(project, task, round?.work));

  useShortcuts((e) => {
    if (e.key !== " ") return false;
    if (!busy) toggle();
    return true;
  });

  return (
    <section className="wk-desk" data-on={(here && !here.paused) || undefined} data-paused={here?.paused || undefined} aria-label="Timer">
      <div className="wk-desk-top">
        <Hourglass timer={here} round={round ? round.work * 60 : null} />
        <div>
          <p className="wk-clock num" role="timer">
            {here ? (
              <Clock key={timerKey(here)} timer={here}>
                {(seconds) => face(here, seconds)}
              </Clock>
            ) : (
              clock(round ? round.work * 60 : 0)
            )}
          </p>
          <p className="wk-clock-note">
            {here
              ? here.paused
                ? "Paused"
                : here.target
                  ? `left in this ${here.target / 60}-minute round`
                  : "on this session"
              : active
                ? `The timer is on ${active.project}. Starting here stops it.`
                : round
                  ? `then a ${round.rest}-minute break`
                  : "Ready when you are"}
          </p>
        </div>

        <div className="wk-desk-side">
          <label>
            <span>{here ? "Working on" : "Start with"}</span>
            <select
              className="adm-select"
              value={task ?? ""}
              disabled={busy}
              onChange={(e) => {
                if (here) void run({ action: "task", id: here.id, task: e.target.value || null });
                else setChosen(e.target.value);
              }}
            >
              {open.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
              <option value="">No task in particular</option>
            </select>
          </label>
          {!here && (
            <fieldset className="wk-modes">
              <legend>Timer</legend>
              {[null, ...ROUNDS].map((r) => {
                const value = r ? String(r.work) : null;
                return (
                  <label key={value ?? "plain"}>
                    <input
                      type="radio"
                      name="mode"
                      checked={(round ? mode : null) === value}
                      onChange={() => setMode(value)}
                    />
                    <span>{r ? `${r.work} / ${r.rest}` : "No limit"}</span>
                  </label>
                );
              })}
            </fieldset>
          )}
          <div className="wk-desk-actions">
            {here ? (
              <>
                <button
                  type="button"
                  className="adm-btn"
                  data-primary=""
                  disabled={busy}
                  aria-keyshortcuts="Space"
                  onClick={toggle}
                >
                  {here.paused ? "Resume" : "Pause"}
                </button>
                <button
                  type="button"
                  className="adm-btn"
                  disabled={busy}
                  onClick={() => void run({ action: "finish", id: here.id })}
                >
                  Stop and save
                </button>
                <button
                  type="button"
                  className="adm-btn"
                  data-quiet=""
                  disabled={busy}
                  onClick={() => {
                    if (confirm("Discard this session? Its time won't be saved."))
                      void run({ action: "discard", id: here.id });
                  }}
                >
                  Discard
                </button>
              </>
            ) : (
              <button
                type="button"
                className="adm-btn"
                data-primary=""
                disabled={busy}
                aria-keyshortcuts="Space"
                onClick={toggle}
              >
                {busy ? "Starting…" : round ? "Start round" : "Start timer"}
              </button>
            )}
          </div>
          <p className="wk-hint">
            <kbd>Space</kbd> {here ? (here.paused ? "resumes" : "pauses") : "starts"}
          </p>
          {error && (
            <p className="adm-msg" role="alert" data-bad="">
              {error}
            </p>
          )}
        </div>
      </div>

      {!here && justEnded && skipped !== justEnded.id ? (
        <LeftOff key={justEnded.id} {...justEnded} />
      ) : (
        last && (
          <p className="wk-last">
            <span>Last note, {last.when}</span>
            {last.note}
          </p>
        )
      )}
      <Tape {...tape} />
    </section>
  );
}
