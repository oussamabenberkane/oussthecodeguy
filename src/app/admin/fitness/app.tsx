"use client";

// The fitness page as one manga page: the splash panel, and beside it the working
// panel whose paper changes with the tab.

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { addDays } from "@/lib/work";
import { WEEKDAYS, weekdayOf, weekStart, type Fitness } from "@/lib/fitness";
import { send } from "../client";
import { AppContext, longDay, type App } from "./bits";
import { Coach } from "./coach";
import { Drills, type DrillPlan } from "./drills";
import { Games } from "./games";
import type { Move, Stance } from "./player";
import { Progress } from "./progress";
import { Splash } from "./splash";
import { isTab, TABS, type Tab } from "./tabs";
import { Today } from "./today";
import { Week } from "./week";

const STANCES: Record<Tab, Stance> = { today: "dribble", week: "hold", drills: "handles", progress: "ready", games: "guard", coach: "spin" };

export function FitnessApp({ server, first }: { server: Fitness; first: Tab }) {
  const router = useRouter();
  const [data, show] = useOptimistic(server, (now: Fitness, change: (d: Fitness) => Fitness) => change(now));
  const [, start] = useTransition();
  const [tab, setTab] = useState(first);
  const [error, setError] = useState<string | null>(null);
  const [struck, strike] = useState<Stance | null>(null);
  const [drills, setDrills] = useState<DrillPlan | null>(null);
  const splash = useRef<{ play: (move: Move) => void }>(null);

  const open = useCallback((next: Tab) => {
    setTab(next);
    setError(null);
    window.history.replaceState(null, "", next === "today" ? "/admin/fitness" : `/admin/fitness?tab=${next}`);
    // A new tab starts at its top: the paper scrolls on a computer, the page on a phone.
    document.getElementById("fit-paper")?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, []);
  const play = useCallback((move: Move) => splash.current?.play(move), []);
  const act = useCallback<App["act"]>(
    (path, method, body, change) =>
      new Promise((done) =>
        start(async () => {
          if (change) show(change);
          setError(null);
          const res = await send(`/api/admin/fitness/${path}`, method, body ?? undefined);
          if (!res.ok) setError(res.error);
          done(res.ok ? ((res.data ?? {}) as Record<string, unknown>) : null);
          if (res.ok) start(() => router.refresh());
        }),
      ),
    [router, show],
  );
  const app = useMemo<App>(() => ({ data, act, open, play, strike }), [data, act, open, play]);

  const plan = data.week[weekdayOf(data.today)];
  const session = data.sessions.find((s) => s.day === data.today && s.weekday !== null);
  const ticked = session ? data.sets.filter((s) => s.session_id === session.id).length : 0;
  const sunday = weekStart(data.today);

  return (
    <AppContext value={app}>
      <h1 className="adm-sr">Fitness</h1>
      <div className="fit-spread" data-tab={tab}>
        <Splash ref={splash} stance={struck ?? STANCES[tab]}>
          <div className="fit-caption">
            <p>{longDay(data.today)}</p>
            <strong>{session?.title ?? plan.title}</strong>
            <p>
              {session?.done
                ? "Done for today."
                : plan.items.length
                  ? `${ticked} of ${plan.items.length} done.`
                  : "Nothing to lift. Let the work sink in."}
            </p>
            <ol className="fit-balls" aria-label="This week">
              {WEEKDAYS.map((name, i) => {
                const day = addDays(sunday, i);
                const trained = data.sessions.some((s) => s.day === day && s.done) || data.games.some((g) => g.day === day);
                const state = trained ? "trained" : data.week[i].kind === "rest" ? "rest" : day < data.today ? "missed" : "to come";
                return (
                  <li key={name} data-state={state} data-now={day === data.today || undefined} title={`${name}: ${state}`}>
                    <span className="adm-sr">{`${name}: ${state}`}</span>
                    <i aria-hidden="true">{name[0]}</i>
                  </li>
                );
              })}
            </ol>
          </div>
        </Splash>

        <div className="fit-side">
          <div
            className="fit-tabs"
            role="tablist"
            aria-label="Fitness"
            onKeyDown={(e) => {
              const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
              if (!step) return;
              const all = Object.keys(TABS).filter(isTab);
              const next = all[(all.indexOf(tab) + step + all.length) % all.length];
              open(next);
              document.getElementById(`fit-tab-${next}`)?.focus();
            }}
          >
            {Object.entries(TABS).map(([id, label]) => (
              <button
                key={id}
                id={`fit-tab-${id}`}
                type="button"
                role="tab"
                data-tint={id}
                aria-selected={id === tab}
                aria-controls="fit-paper"
                tabIndex={id === tab ? 0 : -1}
                onClick={() => open(id as Tab)}
              >
                <span>{label}</span>
              </button>
            ))}
          </div>
          <div id="fit-paper" className="fit-paper" role="tabpanel" aria-labelledby={`fit-tab-${tab}`}>
            {error && (
              <p className="fit-error" role="alert">
                {error}
              </p>
            )}
            <div key={tab} className="fit-turn">
              {tab === "today" && (
                <Today
                  startDrills={(plan) => {
                    setDrills(plan);
                    open("drills");
                  }}
                />
              )}
              {tab === "week" && <Week />}
              {tab === "progress" && <Progress />}
              {tab === "games" && <Games />}
              {tab === "coach" && <Coach />}
            </div>
            {/* Stays, so the clock runs on while another tab is open. */}
            <div className="fit-turn" hidden={tab !== "drills"}>
              <Drills key={drills?.n ?? 0} plan={drills} />
            </div>
          </div>
        </div>
      </div>
    </AppContext>
  );
}
