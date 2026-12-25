"use client";

// Today's session: tick what is done, say how it felt.

import { useState } from "react";
import { addDays } from "@/lib/work";
import {
  FEELS, KINDS, WEEKDAYS, weekdayOf, type DoneSet, type Item, type PlanDay, type Session,
} from "@/lib/fitness";
import { Select } from "../fields";
import { Feel, longDay, NumberField, plain, useApp } from "./bits";
import type { DrillPlan } from "./drills";

export function Today({ startDrills }: { startDrills: (plan: DrillPlan) => void }) {
  const { data } = useApp();
  const [day, setDay] = useState(data.today);
  const [chosen, setChosen] = useState<number | null>(null);
  const session = data.sessions.find((s) => s.day === day && s.weekday !== null && (chosen === null || s.weekday === chosen));
  const slot = chosen ?? session?.weekday ?? weekdayOf(day);
  const plan = data.week[slot];
  const sets = session ? data.sets.filter((s) => s.session_id === session.id) : [];
  const move = (n: number) => {
    setDay(addDays(day, n));
    setChosen(null);
  };
  const drills = plan.items.flatMap((i) => i.drill ?? []);
  // By the day it is really done on, which needn't be the session's own.
  const gameNext = data.week[weekdayOf(addDays(day, 1))].kind === "game";
  const extra = sets.filter((s) => !plan.items.some((i) => i.name === s.exercise));

  return (
    <>
      <header className="fit-head">
        <div>
          <h2>{plan.title}</h2>
          <p className="fit-daynav">
            <button type="button" aria-label="Day before" disabled={day <= addDays(data.today, -14)} onClick={() => move(-1)}>
              ‹
            </button>
            {day === data.today ? "Today" : longDay(day)}
            <button type="button" aria-label="Day after" disabled={day >= data.today} onClick={() => move(1)}>
              ›
            </button>
          </p>
        </div>
        <Select
          className="fit-select"
          aria-label="Session to follow"
          value={String(slot)}
          onChange={(v) => setChosen(Number(v))}
          options={data.week.map((d, i) => ({ value: String(i), label: d.title, hint: WEEKDAYS[i].slice(0, 3) }))}
        />
      </header>

      {gameNext && plan.items.some((i) => i.heavy) && (
        <p className="fit-warn">There is a game the next day. Keep the leg work light, or pick another session.</p>
      )}
      {drills.length > 0 && day === data.today && (
        <button type="button" className="fit-btn" data-big="" onClick={() => startDrills({ ids: drills, weekday: slot, n: Date.now() })}>
          Start the {drills.length} drills
        </button>
      )}

      {plan.items.length ? (
        <ul className="fit-items">
          {plan.items.map((item) => (
            <Row key={`${day}-${slot}-${item.name}`} item={item} plan={plan} day={day} slot={slot} session={session} done={sets.find((s) => s.exercise === item.name)} />
          ))}
          {extra.map((s) => (
            <li key={s.exercise} data-done="">
              <span className="fit-tick" aria-hidden="true">
                <Ring />
              </span>
              <span className="fit-name">{s.exercise}</span>
              <span className="fit-dose">{dose(s)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="fit-empty">
          Rest day. Sleep, eat, walk. If you feel like training anyway, pick another session at the top right.
        </p>
      )}

      {(plan.kind !== "rest" || session) && <Finish key={`${day}-${slot}-${session?.done}`} day={day} slot={slot} plan={plan} session={session} />}
      <BodyWeight />
    </>
  );
}

const dose = (s: Pick<DoneSet, "sets" | "reps" | "unit" | "weight_kg">) =>
  `${s.sets} × ${s.reps}${s.unit === "sec" ? " s" : ""}${s.weight_kg ? ` at ${plain(s.weight_kg)} kg` : ""}`;

/** The hand-drawn circle around what is done. */
function Ring() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <path pathLength="1" d="M30 7C22 2 9 5 6 16c-3 11 6 19 16 18 11-1 16-11 13-20C32 6 22 3 13 7" />
    </svg>
  );
}

function Row({ item, plan, day, slot, session, done }: { item: Item; plan: PlanDay; day: string; slot: number; session?: Session; done?: DoneSet }) {
  const { data, act, play } = useApp();
  const last = data.sets.find((s) => s.exercise === item.name && s.weight_kg && s.day <= day);
  const [sets, setSets] = useState(String(done?.sets ?? item.sets));
  const [reps, setReps] = useState(String(done?.reps ?? item.reps));
  const [kg, setKg] = useState(done?.weight_kg ? plain(done.weight_kg) : done ? "" : last?.weight_kg ? plain(last.weight_kg) : "");
  const now = { sets: Number(sets), reps: Number(reps), weight_kg: item.weight && kg ? Number(kg) : null };
  const changed = done && (now.sets !== done.sets || now.reps !== done.reps || now.weight_kg !== done.weight_kg);

  const save = async (on: boolean) => {
    const id = session?.id ?? "new";
    const res = await act(
      "sessions", "POST",
      { action: "tick", day, weekday: slot, on, item: { ...item, sets: now.sets, reps: now.reps, kg: now.weight_kg } },
      (d) => ({
        ...d,
        sessions: session ? d.sessions : [{ id, day, weekday: slot, kind: plan.kind, title: plan.title, seconds: null, feel: null, note: null, done: false }, ...d.sessions],
        sets: [
          ...(on ? [{ session_id: id, day, exercise: item.name, muscle: item.muscle, unit: item.unit, ...now }] : []),
          ...d.sets.filter((s) => s.session_id !== id || s.exercise !== item.name),
        ],
      }),
    );
    if (res && on) play(res.record ? "dunk" : "pump");
  };

  return (
    <li data-done={done ? "" : undefined}>
      <button type="button" className="fit-tick" role="checkbox" aria-checked={!!done} aria-label={item.name} onClick={() => save(!done)}>
        <Ring />
      </button>
      <span className="fit-name">
        {item.name}
        {item.heavy && <small>Heavy legs</small>}
      </span>
      {item.drill ? (
        <span className="fit-dose">{`${item.sets} × ${item.reps} s`}</span>
      ) : (
        <span className="fit-dose">
          <NumberField label={`Sets of ${item.name}`} value={sets} onChange={setSets} />
          <i>×</i>
          <NumberField label={item.unit === "sec" ? `Seconds of ${item.name}` : `Reps of ${item.name}`} value={reps} onChange={setReps} unit={item.unit === "sec" ? "s" : undefined} />
          {item.weight && <NumberField wide label={`Weight for ${item.name}`} value={kg} onChange={setKg} unit="kg" placeholder="0" />}
          {changed && (
            <button type="button" className="fit-link" onClick={() => save(true)}>
              Save
            </button>
          )}
        </span>
      )}
    </li>
  );
}

function Finish({ day, slot, plan, session }: { day: string; slot: number; plan: PlanDay; session?: Session }) {
  const { act, play } = useApp();
  const [editing, setEditing] = useState(!session?.done);
  const [feel, setFeel] = useState(session?.feel ?? null);
  const [note, setNote] = useState(session?.note ?? "");
  if (!editing && session) {
    return (
      <p className="fit-finished">
        <b>Done.</b> Felt {FEELS[(session.feel ?? 3) - 1].toLowerCase()}.{session.note && ` ${session.note}`}{" "}
        <button type="button" className="fit-link" onClick={() => setEditing(true)}>
          Change
        </button>
      </p>
    );
  }
  return (
    <form
      className="fit-finish"
      onSubmit={async (e) => {
        e.preventDefault();
        const res = await act("sessions", "POST", { action: "finish", day, weekday: slot, feel, note });
        if (!res) return;
        setEditing(false);
        if (!session?.done) play("dunk");
      }}
    >
      <h3>How did it feel?</h3>
      <Feel value={feel} onChange={setFeel} />
      <label>
        <span className="adm-sr">Note</span>
        <input className="fit-input" value={note} maxLength={500} placeholder="Anything to remember, such as a sore knee" onChange={(e) => setNote(e.target.value)} />
      </label>
      <button className="fit-btn" disabled={!feel}>
        {session?.done ? "Save" : `Finish ${KINDS[plan.kind].toLowerCase()} session`}
      </button>
    </form>
  );
}

function BodyWeight() {
  const { data, act } = useApp();
  const today = data.weights.find((w) => w.day === data.today);
  const last = data.weights.at(-1);
  const [kg, setKg] = useState("");
  return (
    <form
      className="fit-inline"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await act("body", "PUT", { day: data.today, kg })) setKg("");
      }}
    >
      <span>Body weight{today ? `: ${plain(today.kg)} kg today` : ""}</span>
      <NumberField wide label="Body weight today" value={kg} onChange={setKg} unit="kg" placeholder={last ? plain(last.kg) : "0"} />
      <button className="fit-btn" data-quiet="" disabled={!kg}>
        Save
      </button>
    </form>
  );
}
