"use client";

// The project timer as the browser sees it. The server holds the truth (which
// session is on, how long it has run); this counts on from there, ends focus
// rounds, and keeps the break between two rounds, which is never logged.

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
  /** Missing from a break stored before addresses used slugs. */
  slug?: string;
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
  const [rest, setBreak] = useBreak();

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
      // Starting that project again ends its break; another project's start doesn't.
      if (rest?.project === project) setBreak(null);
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

/** Ends a focus round when its time is up, and starts the break after it. */
function useRoundEnd(timer: ActiveTimer, run: ReturnType<typeof useTimer>["run"]) {
  const [, setRest] = useBreak();
  return (late: number) => {
    const round = ROUNDS.find((r) => r.work * 60 === timer.target);
    // Found long after it ended: just log it. Nobody is waiting for a break.
    if (round && late < 120) {
      setRest({
        until: Date.now() + (round.rest * 60 - late) * 1000,
        project: timer.project_id,
        slug: timer.project_slug,
        name: timer.project,
        task: timer.task_id,
        focus: round.work,
      });
      roundOver(timer.id);
      notify("Round finished", `${round.work} minutes on ${timer.project}. Take ${round.rest}.`);
    }
    void run({ action: "finish", id: timer.id }, true);
  };
}

function Chip({ timer, here, inTitle }: { timer: ActiveTimer; here: boolean; inTitle: boolean }) {
  const { busy, error, run } = useTimer();
  const roundEnd = useRoundEnd(timer, run);
  return (
    <div className="wk-chip" data-paused={timer.paused || undefined} data-here={here || undefined}>
      <Link href={`/admin/projects/${timer.project_slug}`}>
        <strong className="num">
          <Clock key={timerKey(timer)} timer={timer} onRoundEnd={roundEnd} inTitle={inTitle}>
            {(seconds) => face(timer, seconds)}
          </Clock>
        </strong>
        <span>{timer.project}</span>
      </Link>
      <div>
        <button
          type="button"
          disabled={busy}
          aria-label={`${timer.paused ? "Resume" : "Pause"} ${timer.project}`}
          onClick={() => void run({ action: timer.paused ? "resume" : "pause", id: timer.id })}
        >
          {timer.paused ? "Resume" : "Pause"}
        </button>
        <button
          type="button"
          disabled={busy}
          aria-label={`Stop ${timer.project}`}
          onClick={() => void run({ action: "finish", id: timer.id })}
        >
          Stop
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

/** In the sidebar of every admin page while timers are on or a break is running. */
export function TimerChips({ active }: { active: ActiveTimer[] }) {
  const router = useRouter();
  const path = usePathname();
  const { busy, error, run, start } = useTimer();
  const [stored, setRest] = useBreak();
  // A project whose timer is on again has no break to show.
  const rest = stored && !active.some((t) => t.project_id === stored.project) ? stored : null;

  const said = active.map((t) => `${t.id}:${t.paused}`).join(" ");
  useEffect(() => {
    timerIs(said ? said.split(" ").map((s) => ({ id: s.split(":")[0], paused: s.endsWith("true") })) : []);
  }, [said]);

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

  if (!active.length && !rest) return null;
  const isHere = (slug: string) => path === `/admin/projects/${slug}`;
  // The tab's title follows one clock: this page's, or the first that runs.
  const titled = active.find((t) => isHere(t.project_slug) && !t.paused) ?? active.find((t) => !t.paused);

  return (
    <div className="wk-chips" data-many={active.length + (rest ? 1 : 0) > 1 || undefined}>
      {active.map((t) => (
        <Chip key={t.id} timer={t} here={isHere(t.project_slug)} inTitle={t.id === titled?.id} />
      ))}
      {rest && (
        <div className="wk-chip" data-rest="" data-here={isHere(rest.slug ?? rest.project) || undefined}>
          <Link href={`/admin/projects/${rest.slug ?? rest.project}`}>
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
      )}
      {active.length > 1 && (
        <button type="button" className="wk-stop-all" disabled={busy} onClick={() => void run({ action: "stopAll" })}>
          Stop all
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
