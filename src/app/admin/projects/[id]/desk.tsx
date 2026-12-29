"use client";

// The focus desk: one bar across the page with the clock, the task it is on, where
// you left off and what comes next. It grows while a session is on.

import { useState } from "react";
import { clock, dueLabel, hours, ROUNDS, type ActiveTimer, type Milestone, type Task } from "@/lib/work";
import { send } from "../../client";
import { Select } from "../../fields";
import { useRefresh } from "../../outreach/controls";
import { More } from "../../phone";
import { useShortcuts } from "../keys";
import { Clock, face, timerKey, useStored, useTimer } from "../timer";
import { Hourglass } from "./hourglass";

/** Time spent on the task against its estimate, counting on while the timer runs. */
function Spent({ seconds, estimate }: { seconds: number; estimate: number | null }) {
  if (!estimate) return seconds > 0 ? <span className="num">{hours(seconds)} so far</span> : null;
  return (
    <span className="wk-spent num" data-over={seconds > estimate || undefined}>
      {hours(seconds)} of {hours(estimate)}
      <span className="wk-meter" aria-hidden="true">
        <i style={{ width: `${Math.min(100, (seconds / estimate) * 100)}%` }} />
      </span>
    </span>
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
  milestones,
  today,
  last,
  justEnded,
}: {
  project: string;
  /** Every timer that is on. */
  active: ActiveTimer[];
  tasks: Task[];
  milestones: Milestone[];
  today: string;
  /** The note left at the end of the latest session that has one. */
  last: { note: string; when: string } | null;
  justEnded: { id: string; seconds: number } | null;
}) {
  const { busy: timing, error, run, start } = useTimer();
  const [finishing, setFinishing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [mode, setMode] = useStored("work-mode");
  const [skipped] = useStored("work-note-skipped");
  const [chosen, setChosen] = useState<string | null>(null);
  const busy = timing || finishing;
  const here = active.find((t) => t.project_id === project) ?? null;
  const others = active.filter((t) => t !== here);
  const open = tasks.filter((t) => !t.done || t.id === here?.task_id);
  const round = ROUNDS.find((r) => String(r.work) === mode);
  const id = here ? here.task_id : open.some((t) => t.id === chosen) ? chosen : chosen === "" ? null : (open[0]?.id ?? null);
  const task = tasks.find((t) => t.id === id);
  const next = tasks.find((t) => !t.done && t.id !== id);
  const milestone = milestones.find((m) => m.id === task?.milestone_id);
  const estimate = task?.estimate_minutes ? task.estimate_minutes * 60 : null;

  const toggle = () =>
    void (here ? run({ action: here.paused ? "resume" : "pause", id: here.id }) : start(project, id, round?.work));

  // A session belongs to one task, so the next task gets a session of its own,
  // with a round of the same length if this was one.
  const goTo = (to: Task) => start(project, to.id, here?.target ? here.target / 60 : undefined);

  const finishTask = async () => {
    if (!here || !task) return;
    setFinishing(true);
    setProblem(null);
    const res = await send("/api/admin/work/tasks", "PATCH", { id: task.id, done: true });
    if (res.ok) {
      // The page's backdrop answers to a finished task.
      window.dispatchEvent(new Event("work:done"));
      await (next ? goTo(next) : run({ action: "finish", id: here.id }));
    } else setProblem(res.error);
    setFinishing(false);
  };

  useShortcuts((e) => {
    if (e.key !== " ") return false;
    if (!busy) toggle();
    return true;
  });

  return (
    <section
      className="wk-desk"
      data-on={(here && !here.paused) || undefined}
      data-paused={here?.paused || undefined}
      aria-label="Timer"
    >
      <Hourglass timer={here} round={round ? round.work * 60 : null} />

      <div className="wk-face">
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
            : others.length
              ? `${others.map((t) => t.project).join(" and ")} ${others.length > 1 ? "are" : "is"} on. This one runs alongside.`
              : round
                ? `then a ${round.rest}-minute break`
                : "No time limit"}
        </p>
      </div>

      <div className="wk-now">
        {/* The task's name is the list to choose another from. */}
        <Select
          className="wk-pick"
          aria-label={`${here ? "Working on" : "Start with"} ${task?.title ?? "no task in particular"}`}
          title="Choose another task"
          value={id ?? ""}
          disabled={busy}
          onChange={(to) => {
            if (here) void run({ action: "task", id: here.id, task: to || null });
            else setChosen(to);
          }}
          options={[
            ...open.map((t) => ({
              value: t.id,
              label: t.title,
              hint: t.estimate_minutes ? hours(t.estimate_minutes * 60) : undefined,
            })),
            { value: "", label: "No task in particular" },
          ]}
        >
          <span className="wk-pick-title">{task?.title ?? "No task in particular"}</span>
        </Select>
        {task && (
          <p className="wk-facts">
            {here ? (
              // The server counted this session in the task's time already.
              <Clock key={timerKey(here)} timer={here}>
                {(seconds) => <Spent seconds={task.seconds + seconds - here.seconds} estimate={estimate} />}
              </Clock>
            ) : (
              <Spent seconds={task.seconds} estimate={estimate} />
            )}
            {task.due_on && !task.done && (
              <span data-over={task.due_on <= today || undefined}>{dueLabel(task.due_on, today)}</span>
            )}
            {milestone && <span>{milestone.title}</span>}
          </p>
        )}
      </div>

      <div className="wk-desk-actions">
        <button type="button" className="adm-btn" data-primary="" disabled={busy} aria-keyshortcuts="Space" onClick={toggle}>
          {here ? (here.paused ? "Resume" : "Pause") : timing ? "Starting…" : round ? "Start round" : "Start timer"}
        </button>
        {here ? (
          <>
            <button
              type="button"
              className="adm-btn"
              disabled={busy}
              aria-label="Stop and save"
              onClick={() => void run({ action: "finish", id: here.id })}
            >
              Stop
            </button>
            <More label="More for this session" title={task?.title ?? "This session"}>
              {task && !task.done && (
                <button type="button" className="adm-btn" disabled={busy} onClick={() => void finishTask()}>
                  {finishing ? "Finishing…" : next ? "Done, start next" : "Done, stop"}
                </button>
              )}
              <button
                type="button"
                className="adm-btn"
                data-quiet=""
                disabled={busy}
                onClick={() => {
                  if (confirm("Discard this session? Its time won't be saved.")) void run({ action: "discard", id: here.id });
                }}
              >
                Discard
              </button>
            </More>
          </>
        ) : (
          <More label="Length of the session" title="How long to work">
            <fieldset className="wk-modes">
              <legend className="adm-sr">Length</legend>
              {[null, ...ROUNDS].map((r) => {
                const value = r ? String(r.work) : null;
                return (
                  <label key={value ?? "plain"} title={r ? `${r.work} minutes, then a ${r.rest}-minute break` : undefined}>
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
          </More>
        )}
        <span className="wk-hint">
          <kbd>Space</kbd> {here ? (here.paused ? "resumes" : "pauses") : "starts"}
        </span>
        {(error || problem) && (
          <p className="adm-msg" role="alert" data-bad="">
            {error || problem}
          </p>
        )}
      </div>

      <div className="wk-aside">
        {!here && justEnded && skipped !== justEnded.id ? (
          <LeftOff key={justEnded.id} {...justEnded} />
        ) : (
          last && (
            <p className="wk-last" title={last.note}>
              <span>Where you left off, {last.when}</span>
              {last.note}
            </p>
          )
        )}
        {here && next && (
          <div className="wk-next">
            <p title={next.title}>
              <span>Next</span>
              {next.title}
            </p>
            <button
              type="button"
              className="adm-btn"
              disabled={busy}
              aria-label={`Switch to ${next.title}`}
              title="Leaves this task open"
              onClick={() => void goTo(next)}
            >
              Switch
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
