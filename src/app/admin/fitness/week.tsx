"use client";

// The programme: seven days, each opened in place to edit it. Nothing is sent
// until "Save week".

import { useState } from "react";
import { addDays } from "@/lib/work";
import {
  CATALOGUE, defaultWeek, drillItem, DRILLS, GOALS, KINDS, legsBeforeGame, MUSCLES, SKILLS, WEEKDAYS, weekdayOf, weekStart,
  type DayKind, type Goal, type Item, type Muscle, type PlanDay,
} from "@/lib/fitness";
import { Select, toOptions } from "../fields";
import { NumberField, useApp } from "./bits";

const OWN = "own";
const EXERCISES = [
  ...CATALOGUE.map((i) => ({ value: i.name, label: i.name, hint: MUSCLES[i.muscle] })),
  { value: OWN, label: "Another exercise", hint: "Name it yourself" },
];
const COURT = DRILLS.map((d) => ({ value: d.id, label: d.name, hint: SKILLS[d.skill] }));

export function Week() {
  const { data, act, play } = useApp();
  const [draft, setDraft] = useState<PlanDay[] | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const week = draft ?? data.week;
  const clash = legsBeforeGame(week);
  const sunday = weekStart(data.today);
  const set = (i: number, day: PlanDay) => setDraft(week.map((d, k) => (k === i ? day : d)));
  const swap = (i: number, by: number) => {
    const to = (i + by + 7) % 7, next = [...week];
    [next[i], next[to]] = [next[to], next[i]];
    setDraft(next);
    if (open === i) setOpen(to);
  };

  return (
    <>
      <header className="fit-head">
        <h2>Your week</h2>
        <Select
          className="fit-select"
          aria-label="Main goal"
          options={toOptions(GOALS)}
          value={goal ?? data.settings.goal}
          onChange={(v) => {
            // A new goal brings its own week, to look over before it is saved.
            setGoal(v as Goal);
            setDraft(defaultWeek(v as Goal));
            setOpen(null);
          }}
        />
      </header>
      {clash.map((i) => (
        <p key={i} className="fit-warn">
          {WEEKDAYS[i]} has heavy leg work and {WEEKDAYS[(i + 1) % 7]} is a game. Move one of them.
        </p>
      ))}

      <ol className="fit-week">
        {week.map((d, i) => {
          const day = addDays(sunday, i);
          const done = data.sessions.some((s) => s.day === day && s.done);
          return (
            <li key={i} data-kind={d.kind} data-open={open === i || undefined} data-now={i === weekdayOf(data.today) || undefined}>
              <div className="fit-day">
                <button type="button" className="fit-day-open" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                  <span>{WEEKDAYS[i]}</span>
                  <strong>{d.title}</strong>
                  <small>{done ? "Done" : d.items.length ? `${KINDS[d.kind]}, ${d.items.length}` : KINDS[d.kind]}</small>
                </button>
                <button type="button" className="fit-swap" aria-label={`Move ${d.title} a day earlier`} onClick={() => swap(i, -1)}>
                  ▲
                </button>
                <button type="button" className="fit-swap" aria-label={`Move ${d.title} a day later`} onClick={() => swap(i, 1)}>
                  ▼
                </button>
              </div>
              {open === i && <Editor day={d} set={(next) => set(i, next)} />}
            </li>
          );
        })}
      </ol>

      {draft && (
        <div className="fit-save">
          <button
            type="button"
            className="fit-btn"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const ok = await act("plan", "PUT", { days: week, ...(goal && { goal }) }, (d) => ({ ...d, week, settings: { ...d.settings, goal: goal ?? d.settings.goal } }));
              setBusy(false);
              if (!ok) return;
              setDraft(null);
              setGoal(null);
              play("pump");
            }}
          >
            {busy ? "Saving…" : "Save week"}
          </button>
          <button
            type="button"
            className="fit-btn"
            data-quiet=""
            onClick={() => {
              setDraft(null);
              setGoal(null);
            }}
          >
            Discard changes
          </button>
        </div>
      )}
    </>
  );
}

function Editor({ day, set }: { day: PlanDay; set: (day: PlanDay) => void }) {
  const [own, setOwn] = useState<{ name: string; muscle: Muscle; weight: boolean } | null>(null);
  const court = day.kind === "court";
  const change = (i: number, over: Partial<Item>) => set({ ...day, items: day.items.map((x, k) => (k === i ? { ...x, ...over } : x)) });
  const add = (item: Item) => {
    if (!day.items.some((x) => x.name === item.name)) set({ ...day, items: [...day.items, item] });
  };
  return (
    <div className="fit-editor">
      <div className="fit-row">
        <label className="fit-grow">
          <span className="adm-sr">Name of the session</span>
          <input className="fit-input" value={day.title} maxLength={60} onChange={(e) => set({ ...day, title: e.target.value })} />
        </label>
        <Select
          className="fit-select"
          aria-label="Kind of day"
          options={toOptions(KINDS)}
          value={day.kind}
          onChange={(v) => set({ ...day, kind: v as DayKind, items: v === "rest" ? [] : day.items, title: day.title === KINDS[day.kind] || day.kind === "rest" ? KINDS[v as DayKind] : day.title })}
        />
      </div>
      {day.items.map((item, i) => (
        <div key={item.name} className="fit-row">
          <span className="fit-name">{item.name}</span>
          {item.drill ? (
            <span className="fit-dose">{`${item.sets} × ${item.reps} s`}</span>
          ) : (
            <span className="fit-dose">
              <NumberField label={`Sets of ${item.name}`} value={item.sets ? String(item.sets) : ""} onChange={(v) => change(i, { sets: Math.min(20, Math.round(Number(v))) })} />
              <i>×</i>
              <NumberField label={`Reps of ${item.name}`} value={item.reps ? String(item.reps) : ""} onChange={(v) => change(i, { reps: Math.min(item.unit === "sec" ? 3600 : 100, Math.round(Number(v))) })} unit={item.unit === "sec" ? "s" : undefined} />
            </span>
          )}
          <button type="button" className="fit-link" aria-label={`Remove ${item.name}`} onClick={() => set({ ...day, items: day.items.filter((_, k) => k !== i) })}>
            Remove
          </button>
        </div>
      ))}
      {day.kind !== "rest" && !own && (
        <Select
          className="fit-select"
          aria-label={court ? "Add a drill" : "Add an exercise"}
          options={court ? COURT : EXERCISES}
          value=""
          onChange={(v) => {
            if (court) add(drillItem(v));
            else if (v === OWN) setOwn({ name: "", muscle: "quads", weight: true });
            else add(CATALOGUE.find((x) => x.name === v)!);
          }}
        >
          <span className="fld-value">{court ? "Add a drill" : "Add an exercise"}</span>
        </Select>
      )}
      {own && (
        <form
          className="fit-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (!own.name.trim()) return;
            add({ name: own.name.trim(), sets: 3, reps: 10, unit: "reps", muscle: own.muscle, weight: own.weight, heavy: false });
            setOwn(null);
          }}
        >
          <input className="fit-input fit-grow" autoFocus aria-label="Exercise" placeholder="Exercise" maxLength={80} value={own.name} onChange={(e) => setOwn({ ...own, name: e.target.value })} />
          <Select className="fit-select" aria-label="Works the" options={toOptions(MUSCLES)} value={own.muscle} onChange={(v) => setOwn({ ...own, muscle: v as Muscle })} />
          <label className="fit-check">
            <input type="checkbox" checked={own.weight} onChange={(e) => setOwn({ ...own, weight: e.target.checked })} /> Uses a weight
          </label>
          <button className="fit-btn" data-quiet="">
            Add
          </button>
        </form>
      )}
    </div>
  );
}
