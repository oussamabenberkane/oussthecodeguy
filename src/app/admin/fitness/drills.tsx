"use client";

// Build a drill session, then follow the clock: work, rest, next drill. The clock
// counts from the time of day, so it is right even after the screen was locked.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { drillSeconds, DRILLS, findDrill, PRESETS, SKILLS, type Drill, type Skill } from "@/lib/fitness";
import { clock, useApp } from "./bits";
import type { Move, Stance } from "./player";

export interface DrillPlan {
  ids: string[];
  /** The day of the programme it counts for. */
  weekday: number;
  /** Tells one request to start from the next. */
  n: number;
}

interface Step {
  drill: Drill;
  index: number;
  round: number;
  kind: "ready" | "work" | "rest";
  seconds: number;
}
const READY = 8;
const steps = (drills: Drill[]): Step[] =>
  drills.flatMap((drill, index) => [
    { drill, index, round: 0, kind: "ready" as const, seconds: READY },
    ...Array.from({ length: drill.rounds }, (_, i): Step[] => [
      { drill, index, round: i + 1, kind: "work", seconds: drill.work },
      ...(i < drill.rounds - 1 && drill.rest ? [{ drill, index, round: i + 1, kind: "rest" as const, seconds: drill.rest }] : []),
    ]).flat(),
  ]);

const LOOK: Record<Skill, { stance: Stance; move?: Move }> = {
  handles: { stance: "handles" },
  finishing: { stance: "run", move: "dunk" },
  shooting: { stance: "dribble", move: "shot" },
  defence: { stance: "guard" },
  conditioning: { stance: "run" },
};

const MUTE = "fit-mute";

/** Short tones: one for each of the last three seconds, a higher one at the change. */
function useBeep() {
  const audio = useRef<AudioContext | null>(null);
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    // Read after the first paint: the server can't know it.
    const saved = window.setTimeout(() => setMuted(window.localStorage.getItem(MUTE) === "1"), 0);
    return () => {
      window.clearTimeout(saved);
      void audio.current?.close();
      audio.current = null;
    };
  }, []);
  const beep = useCallback((high: boolean) => {
    const ctx = audio.current;
    if (!ctx) return;
    const tone = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime, long = high ? 0.45 : 0.12;
    tone.type = "square";
    tone.frequency.value = high ? 988 : 660;
    gain.gain.setValueAtTime(0.07, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    tone.connect(gain).connect(ctx.destination);
    tone.start(at);
    tone.stop(at + long);
  }, []);
  return {
    muted,
    beep: useCallback((high: boolean) => !muted && beep(high), [muted, beep]),
    /** Browsers only allow sound that starts from a click. */
    wake: () => void (audio.current ??= new AudioContext()).resume(),
    toggle: () => {
      window.localStorage.setItem(MUTE, muted ? "0" : "1");
      setMuted(!muted);
    },
  };
}

export function Drills({ plan }: { plan: DrillPlan | null }) {
  const [picked, setPicked] = useState<string[]>(plan?.ids ?? PRESETS[0].drills);
  const [skill, setSkill] = useState<Skill>("handles");
  const [running, setRunning] = useState(false);
  const sound = useBeep();
  const drills = useMemo(() => picked.flatMap((id) => findDrill(id) ?? []), [picked]);
  const total = drills.reduce((n, d) => n + drillSeconds(d) + READY, 0);

  if (running) return <Runner drills={drills} weekday={plan?.weekday ?? null} sound={sound} close={() => setRunning(false)} />;
  return (
    <>
      <header className="fit-head">
        <h2>Drills</h2>
        <button type="button" className="fit-btn" data-quiet="" aria-pressed={!sound.muted} onClick={sound.toggle}>
          Sound {sound.muted ? "off" : "on"}
        </button>
      </header>
      <div className="fit-presets">
        {PRESETS.map((p) => (
          <button key={p.name} type="button" className="fit-chip" aria-pressed={p.drills.join() === picked.join()} onClick={() => setPicked(p.drills)}>
            {p.name}
          </button>
        ))}
      </div>

      {drills.length > 0 ? (
        <ol className="fit-queue">
          {drills.map((d) => (
            <li key={d.id}>
              <span>
                <b>{d.name}</b> {d.cue}
              </span>
              <small>{clock(drillSeconds(d))}</small>
              <button type="button" className="fit-link" aria-label={`Remove ${d.name}`} onClick={() => setPicked(picked.filter((id) => id !== d.id))}>
                Remove
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="fit-empty">Pick a session above, or add drills one by one below.</p>
      )}
      <button
        type="button"
        className="fit-btn"
        data-big=""
        disabled={!drills.length}
        onClick={() => {
          sound.wake();
          setRunning(true);
        }}
      >
        Start, {Math.max(1, Math.round(total / 60))} min
      </button>

      <h3 className="fit-sub">Add a drill</h3>
      <div className="fit-seg" role="group" aria-label="Skill">
        {(Object.keys(SKILLS) as Skill[]).map((s) => (
          <button key={s} type="button" aria-pressed={s === skill} onClick={() => setSkill(s)}>
            {SKILLS[s]}
          </button>
        ))}
      </div>
      <ul className="fit-library">
        {DRILLS.filter((d) => d.skill === skill).map((d) => {
          const on = picked.includes(d.id);
          return (
            <li key={d.id}>
              <button type="button" aria-pressed={on} onClick={() => setPicked(on ? picked.filter((id) => id !== d.id) : [...picked, d.id])}>
                <b>{d.name}</b>
                <span>{d.cue}</span>
                <small>
                  {d.rounds} × {d.work} s
                </small>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Runner({
  drills, weekday, sound, close,
}: {
  drills: Drill[];
  weekday: number | null;
  sound: ReturnType<typeof useBeep>;
  close: () => void;
}) {
  const { act, play, strike } = useApp();
  const list = useMemo(() => steps(drills), [drills]);
  const [at, setAt] = useState(0);
  const [left, setLeft] = useState(list[0].seconds);
  const [paused, setPaused] = useState(false);
  const [saving, setSaving] = useState(false);
  const over = at >= list.length;
  const step = list[Math.min(at, list.length - 1)];
  /** When the current step ends, by the computer's clock; 0 until the clock starts. */
  const ends = useRef(0);
  const [worked, setWorked] = useState(0);
  /** The drills finished to the last round, in case it is stopped early. */
  const finished = [...new Set(list.filter((s, i) => s.kind === "work" && s.round === s.drill.rounds && i < at).map((s) => s.drill.id))];

  const go = useCallback((to: number, from = Date.now()) => {
    setAt(to);
    if (to < list.length) {
      ends.current = from + list[to].seconds * 1000;
      setLeft(list[to].seconds);
    }
  }, [list]);

  useEffect(() => {
    if (paused || over) return;
    if (!ends.current) ends.current = Date.now() + list[at].seconds * 1000;
    let said = Math.ceil((ends.current - Date.now()) / 1000);
    const timer = window.setInterval(() => {
      const now = Math.ceil((ends.current - Date.now()) / 1000);
      if (now === said) return;
      const spent = Math.max(0, Math.min(said, list[at].seconds) - Math.max(0, now));
      if (list[at].kind === "work") setWorked((n) => n + spent);
      said = now;
      if (now > 0) {
        setLeft(now);
        if (now <= 3) sound.beep(false);
        return;
      }
      sound.beep(true);
      // Straight on from when it ended, so time in a pocket isn't added.
      go(at + 1, Math.max(ends.current, Date.now() - 1000));
    }, 100);
    return () => window.clearInterval(timer);
  }, [at, go, list, over, paused, sound]);

  // The player does what the drill asks for.
  const { kind, drill } = step;
  useEffect(() => {
    if (over) return strike(null);
    const look = LOOK[drill.skill];
    strike(kind === "work" ? look.stance : "hold");
    if (kind !== "work" || !look.move || paused) return;
    const { move } = look;
    play(move);
    const again = window.setInterval(() => play(move), 9000);
    return () => window.clearInterval(again);
  }, [at, drill, kind, over, paused, play, strike]);
  useEffect(() => () => strike(null), [strike]);

  // Keeps a phone's screen on while the clock runs, where the browser can.
  useEffect(() => {
    if (paused || over || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null, gone = false;
    const ask = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then((l) => {
        if (gone) void l.release();
        else lock = l;
      }, () => {});
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release();
    };
  }, [paused, over]);

  const save = async () => {
    setSaving(true);
    const res = await act("sessions", "POST", { action: "drills", drills: finished, seconds: Math.max(1, worked), ...(weekday !== null && { weekday }) });
    setSaving(false);
    if (!res) return;
    close();
    play("dunk");
  };

  if (over || saving) {
    return (
      <div className="fit-runner" data-kind="over">
        <h2>All drills done</h2>
        <p className="fit-clock">{clock(worked)}</p>
        <p>of work, rest not counted.</p>
        <div className="fit-row">
          <button type="button" className="fit-btn" data-big="" disabled={saving || !finished.length} onClick={save}>
            {saving ? "Saving…" : "Save session"}
          </button>
          <button type="button" className="fit-btn" data-quiet="" onClick={close}>
            Don&apos;t save
          </button>
        </div>
      </div>
    );
  }
  const next = list.slice(at + 1).find((s) => s.kind === "ready")?.drill;
  return (
    <div className="fit-runner" data-kind={kind} data-paused={paused || undefined}>
      <p>
        Drill {step.index + 1} of {drills.length}
      </p>
      <h2>{drill.name}</h2>
      <p>{drill.cue}</p>
      <p className="fit-clock" role="timer" aria-label={`${left} seconds left`}>
        {clock(Math.max(0, left))}
      </p>
      <p className="fit-phase" aria-live="polite">
        {kind === "ready" ? "Get ready" : `${kind === "work" ? "Go" : "Rest"}, round ${step.round} of ${drill.rounds}`}
      </p>
      <div className="fit-bar" aria-hidden="true">
        <i style={{ transform: `scaleX(${left / step.seconds})` }} />
      </div>
      <div className="fit-row">
        <button
          type="button"
          className="fit-btn"
          data-big=""
          onClick={() => {
            if (paused) ends.current = Date.now() + left * 1000;
            sound.wake();
            setPaused(!paused);
          }}
        >
          {paused ? "Go on" : "Pause"}
        </button>
        <button type="button" className="fit-btn" data-quiet="" onClick={() => go(at + 1)}>
          Skip
        </button>
        <button type="button" className="fit-btn" data-quiet="" onClick={() => (finished.length ? void save() : close())}>
          {finished.length ? `Stop and save ${finished.length}` : "Stop"}
        </button>
      </div>
      {next && <p>Next: {next.name}</p>}
    </div>
  );
}
