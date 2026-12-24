"use client";

// The project timer as the browser sees it. The server holds the truth (which
// session is on, how long it has run); this counts on from there, ends focus
// rounds, and keeps the break between two rounds, which is never logged.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { clock, ROUNDS, type ActiveTimer } from "@/lib/work";
import { send } from "../client";
import { chime, follow, roundOver, timerIs } from "./sounds";

// ── small things kept in this browser ────────────────────────────────────────

const CHANGED = "work-stored";

/** A string in localStorage that every component and tab sees change. */
export function useStored(key: string): [string | null, (value: string | null) => void] {
  const value = useSyncExternalStore(
    (notify) => {
      window.addEventListener("storage", notify);
      window.addEventListener(CHANGED, notify);
      return () => {
        window.removeEventListener("storage", notify);
        window.removeEventListener(CHANGED, notify);
      };
    },
    () => localStorage.getItem(key),
    () => null,
  );
  const set = (next: string | null) => {
    if (next === null) localStorage.removeItem(key);
    else localStorage.setItem(key, next);
    window.dispatchEvent(new Event(CHANGED));
  };
  return [value, set];
}

interface Break {
  until: number;
  project: string;
  name: string;
  task: string | null;
  focus: number;
}

function useBreak(): [Break | null, (next: Break | null) => void] {
  const [raw, set] = useStored("work-break");
  let value: Break | null = null;
  try {
    value = raw ? (JSON.parse(raw) as Break) : null;
  } catch {
    // Not ours: treat it as no break.
  }
  return [value, (next) => set(next && JSON.stringify(next))];
}

// ── notifications (sounds are in sounds.ts) ──────────────────────────────────

/** Browsers only ask after a click, so the click that starts a round does. */
function allowNotices() {
  if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
}

function notify(title: string, body: string) {
  try {
    if (Notification.permission === "granted") new Notification(title, { body });
  } catch {
    // Phones only allow notifications from a service worker.
  }
}

// ── the timer itself ─────────────────────────────────────────────────────────

export function useTimer() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, begin] = useTransition();
  const [, setBreak] = useBreak();

  /** `quiet` when the end of the session was already announced, or shouldn't be. */
  const run = async (body: Record<string, unknown>, quiet = false) => {
    const answered = follow(body.action, body.id, quiet);
    setBusy(true);
    setError(null);
    const res = await send("/api/admin/work/timer", "POST", body);
    answered(res.ok);
    setBusy(false);
    if (!res.ok) setError(res.error);
    begin(() => router.refresh());
    return res.ok;
  };
  return {
    busy: busy || pending,
    error,
    run,
    start: (project: string, task: string | null, focus?: number) => {
      if (focus) allowNotices();
      setBreak(null);
      return run({ action: "start", project, task, focus });
    },
  };
}

/**
 * Seconds counting up from what the server sent. Render it with a `key` that
 * changes with that figure (see timerKey), so a new one starts a new count.
 */
export function Clock({
  timer,
  onRoundEnd,
  inTitle,
  children,
}: {
  timer: ActiveTimer;
  onRoundEnd?: (late: number) => void;
  inTitle?: boolean;
  children: (seconds: number) => React.ReactNode;
}) {
  const [extra, setExtra] = useState(0);
  const { paused, seconds, target, project } = timer;
  const total = seconds + extra;

  useEffect(() => {
    if (paused) return;
    const from = Date.now();
    const id = setInterval(() => setExtra(Math.floor((Date.now() - from) / 1000)), 1000);
    return () => clearInterval(id);
  }, [paused]);

  const ended = useRef(false);
  useEffect(() => {
    if (!target || paused || total < target || ended.current) return;
    ended.current = true;
    onRoundEnd?.(total - target);
  });

  const label = `${target ? clock(Math.max(0, target - total)) : clock(total)} ${project}`;
  useEffect(() => {
    if (!inTitle || paused) return;
    const before = document.title;
    document.title = label;
    return () => {
      document.title = before;
    };
  }, [inTitle, paused, label]);

  return children(target ? Math.min(total, target) : total);
}

export const timerKey = (t: ActiveTimer) => `${t.id}:${t.seconds}:${t.paused}`;

/** What the clock shows: time left in a focus round, or time worked. */
export const face = (timer: ActiveTimer, seconds: number) => clock(timer.target ? timer.target - seconds : seconds);

function Countdown({ until, onEnd }: { until: number; onEnd: () => void }) {
  const [left, setLeft] = useState<number | null>(null);
  const ended = useRef(false);
  useEffect(() => {
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds > 0 || ended.current) return;
      ended.current = true;
      onEnd();
    };
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [until, onEnd]);
  return <>{left === null ? "" : left > 0 ? clock(left) : "Break is over"}</>;
}

const endOfBreak = () => {
  void chime();
  notify("Break is over", "Start the next round when you’re ready.");
};

/** In the sidebar of every admin page while a timer is on or a break is running. */
export function TimerChip({ active }: { active: ActiveTimer | null }) {
  const router = useRouter();
  const { busy, error, run, start } = useTimer();
  const [rest, setRest] = useBreak();

  const [id, paused] = [active?.id, !!active?.paused];
  useEffect(() => timerIs(id ? { id, paused } : null), [id, paused]);

  // After a while away (a closed laptop, another device), ask the server again.
  useEffect(() => {
    let hidden = 0;
    const check = () => {
      if (document.hidden) hidden = Date.now();
      else if (hidden && Date.now() - hidden > 60_000) router.refresh();
    };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [router]);

  if (!active) {
    if (!rest) return null;
    return (
      <div className="wk-chip" data-rest="">
        <Link href={`/admin/projects/${rest.project}`}>
          <strong className="num" role="status">
            <Countdown key={rest.until} until={rest.until} onEnd={endOfBreak} />
          </strong>
          <span>{rest.name}</span>
        </Link>
        <div>
          <button type="button" disabled={busy} onClick={() => void start(rest.project, rest.task, rest.focus)}>
            Next round
          </button>
          <button type="button" onClick={() => setRest(null)}>
            Done
          </button>
        </div>
      </div>
    );
  }

  const roundEnd = (late: number) => {
    const round = ROUNDS.find((r) => r.work * 60 === active.target);
    // Found long after it ended: just log it. Nobody is waiting for a break.
    if (round && late < 120) {
      setRest({
        until: Date.now() + (round.rest * 60 - late) * 1000,
        project: active.project_id,
        name: active.project,
        task: active.task_id,
        focus: round.work,
      });
      roundOver(active.id);
      notify("Round finished", `${round.work} minutes on ${active.project}. Take ${round.rest}.`);
    }
    void run({ action: "finish", id: active.id }, true);
  };

  return (
    <div className="wk-chip" data-paused={active.paused || undefined}>
      <Link href={`/admin/projects/${active.project_id}`}>
        <strong className="num">
          <Clock key={timerKey(active)} timer={active} onRoundEnd={roundEnd} inTitle>
            {(seconds) => face(active, seconds)}
          </Clock>
        </strong>
        <span>{active.project}</span>
      </Link>
      <div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run({ action: active.paused ? "resume" : "pause", id: active.id })}
        >
          {active.paused ? "Resume" : "Pause"}
        </button>
        <button type="button" disabled={busy} onClick={() => void run({ action: "finish", id: active.id })}>
          Stop
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

/** Starts the timer on a project straight from a list. */
export function StartButton({ project, task, on }: { project: string; task: string | null; on: boolean }) {
  const { busy, error, start } = useTimer();
  if (on) return <span className="adm-pill wk-on">Timer on</span>;
  return (
    <span className="wk-start">
      <button type="button" className="adm-btn" disabled={busy} onClick={() => void start(project, task)}>
        {busy ? "Starting…" : "Start timer"}
      </button>
      {error && (
        <span className="adm-msg" role="alert" data-bad="">
          {error}
        </span>
      )}
    </span>
  );
}
