"use client";

// Today, one button in the top row (T): the hours at the desk against the daily
// goal, the timers that are on, and the tasks picked for the day from any project.

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { hours, type ActiveTimer, type TodayTask } from "@/lib/work";
import { send } from "../client";
import { Select } from "../fields";
import { useRefresh } from "../outreach/controls";
import { SheetHead } from "../phone";
import { useShortcuts } from "./keys";
import { Clock, face, timerKey, useTimer } from "./timer";

const ID = "wk-today";
const RING = 2 * Math.PI * 6;
const close = () => document.getElementById(ID)?.hidePopover();

export interface Goal {
  /** Seconds a day, or 0 for none. */
  goal: number;
  /** Real seconds at the desk today, when the page was sent. */
  worked: number;
  /** Days in a row up to yesterday that reached the goal. */
  streak: number;
}

/** `worked`, counting on while any timer runs. */
function Live({ active, worked, children }: { active: ActiveTimer[]; worked: number; children: (seconds: number) => ReactNode }) {
  const running = active.find((t) => !t.paused);
  if (!running) return children(worked);
  return (
    <Clock key={timerKey(running)} timer={running}>
      {(seconds) => children(worked + Math.max(0, seconds - running.seconds))}
    </Clock>
  );
}

function Row({ task, on }: { task: TodayTask; on: boolean }) {
  const [done, setDone] = useState(task.done);
  const [error, setError] = useState<string | null>(null);
  const { refresh } = useRefresh();
  const { busy, start } = useTimer();
  const patch = async (body: Record<string, unknown>) => {
    const res = await send("/api/admin/work/tasks", "PATCH", { id: task.id, ...body });
    setError(res.ok ? null : res.error);
    if (res.ok) refresh();
    return res.ok;
  };
  return (
    <li data-done={done || undefined}>
      <label className="wk-check">
        <input
          type="checkbox"
          checked={done}
          onChange={async () => {
            setDone(!done);
            if (!done) window.dispatchEvent(new Event("work:done"));
            if (!(await patch({ done: !done }))) setDone(done);
          }}
        />
        <span className="adm-sr">{task.title} is done</span>
      </label>
      <p>
        {task.title}
        <small>
          <Link href={`/admin/projects/${task.project_slug}`} onClick={close}>
            {task.project}
          </Link>
          {task.estimate_minutes
            ? ` · ${hours(task.seconds)} of ${hours(task.estimate_minutes * 60)}`
            : task.seconds > 0 && ` · ${hours(task.seconds)}`}
          {on && " · Timer on"}
        </small>
        {error && <small role="alert">{error}</small>}
      </p>
      {!done && !on && (
        <button type="button" className="adm-btn" disabled={busy} onClick={() => void start(task.project_id, task.id)}>
          Start
        </button>
      )}
      <button
        type="button"
        className="adm-btn"
        data-quiet=""
        aria-label={`Take ${task.title} off today`}
        title="Take off today"
        onClick={() => void patch({ pinned: false })}
      >
        ×
      </button>
    </li>
  );
}

function Running({ timer }: { timer: ActiveTimer }) {
  const { busy, error, run } = useTimer();
  return (
    <li data-paused={timer.paused || undefined}>
      <strong className="num">
        <Clock key={timerKey(timer)} timer={timer}>
          {(seconds) => face(timer, seconds)}
        </Clock>
      </strong>
      <p>
        {timer.project}
        <small>{timer.task ?? "No task in particular"}</small>
        {error && <small role="alert">{error}</small>}
      </p>
      <button
        type="button"
        className="adm-btn"
        disabled={busy}
        onClick={() => void run({ action: timer.paused ? "resume" : "pause", id: timer.id })}
      >
        {timer.paused ? "Resume" : "Pause"}
      </button>
      <button type="button" className="adm-btn" disabled={busy} onClick={() => void run({ action: "finish", id: timer.id })}>
        Stop
      </button>
    </li>
  );
}

export function Today({ active, tasks, goal, desk }: { desk?: boolean; active: ActiveTimer[]; tasks: TodayTask[]; goal: Goal }) {
  const { busy, error, run } = useTimer();
  const [problem, setProblem] = useState<string | null>(null);
  const { refresh } = useRefresh();
  useShortcuts((e) => {
    if (e.key.toLowerCase() !== "t" || e.shiftKey) return false;
    document.getElementById(ID)?.showPopover();
    return true;
  });
  const done = tasks.filter((t) => t.done).length;
  const target = goal.goal;

  return (
    <>
      <button type="button" className="wk-tab-btn wk-today-btn" popoverTarget={ID} title="Today (T)">
        {target > 0 && (
          <Live active={active} worked={goal.worked}>
            {(worked) => (
              <svg viewBox="0 0 16 16" aria-hidden="true" data-met={worked >= target || undefined}>
                <circle cx="8" cy="8" r="6" />
                <circle cx="8" cy="8" r="6" strokeDasharray={`${Math.min(1, worked / target) * RING} ${RING}`} />
              </svg>
            )}
          </Live>
        )}
        Today
        {desk ? (
          <Live active={active} worked={goal.worked}>
            {(worked) => <span className="num">{hours(worked)}{target > 0 && ` / ${hours(target)}`}</span>}
          </Live>
        ) : tasks.length > 0 && (
          <span className="num">
            {done}/{tasks.length}
          </span>
        )}
      </button>

      <div id={ID} popover="auto" className="adm-sheet wk-pop adm-panel wk-today">
        <SheetHead title="Today" target={ID} />
        <header>
          <h3>Today</h3>
          <Live active={active} worked={goal.worked}>
            {(worked) => (
              <span className="num">
                {hours(worked)}
                {target > 0 && ` of ${hours(target)}`} at the desk
              </span>
            )}
          </Live>
        </header>

        <div className="wk-goal">
          {target > 0 && (
            <Live active={active} worked={goal.worked}>
              {(worked) => {
                const streak = goal.streak + (worked >= target ? 1 : 0);
                return (
                  <>
                    <span className="wk-meter" aria-hidden="true">
                      <i style={{ width: `${Math.min(100, (worked / target) * 100)}%` }} />
                    </span>
                    <p>
                      {worked >= target ? "Goal reached." : `${hours(target - worked)} to go.`}
                      {streak > 0 && ` ${streak} ${streak === 1 ? "day" : "days"} in a row.`}
                    </p>
                  </>
                );
              }}
            </Live>
          )}
          <label>
            <span>Daily goal</span>
            <Select
              value={String(target / 60)}
              onChange={async (minutes) => {
                const res = await send("/api/admin/work/goal", "POST", { minutes: Number(minutes) });
                setProblem(res.ok ? null : res.error);
                if (res.ok) refresh();
              }}
              options={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((h) => ({
                value: String(h * 60),
                label: h ? `${h}h a day` : "No goal",
              }))}
            />
          </label>
        </div>

        {active.length > 0 && (
          <section aria-label="Running timers">
            <ul className="wk-day">
              {active.map((t) => (
                <Running key={t.id} timer={t} />
              ))}
            </ul>
            {active.length > 1 && (
              <button type="button" className="adm-btn" disabled={busy} onClick={() => void run({ action: "stopAll" })}>
                Stop all
              </button>
            )}
          </section>
        )}

        <section aria-label="Tasks for today">
          <p className="adm-sub">Tasks for today</p>
          {tasks.length === 0 ? (
            <p className="adm-empty">
              Star a task to see it here.
            </p>
          ) : (
            <ul className="wk-day">
              {tasks.map((t) => (
                <Row key={`${t.id}:${t.done}`} task={t} on={active.some((a) => a.task_id === t.id)} />
              ))}
            </ul>
          )}
        </section>
        {(problem || error) && (
          <p className="adm-msg" role="alert" data-bad="">
            {problem || error}
          </p>
        )}
      </div>
    </>
  );
}
