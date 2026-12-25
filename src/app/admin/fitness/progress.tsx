"use client";

// How high, how strong, how much and how heavy.

import { useState } from "react";
import { addDays } from "@/lib/work";
import { bestTest, liftRecords, MUSCLES, RIM, setsByMuscle, TESTS, weekStart, type TestKind } from "@/lib/fitness";
import { DateField } from "../fields";
import { Block, LineChart, NumberField, plain, Remove, shortDay, useApp } from "./bits";

export function Progress() {
  return (
    <>
      <header className="fit-head">
        <h2>Progress</h2>
      </header>
      <Reach />
      <Tests />
      <Lifts />
      <Volume />
      <Weight />
    </>
  );
}

/** The rim, drawn to scale, and how close a jump gets to it. */
function Reach() {
  const { data, act } = useApp();
  const { reach_cm, target_cm } = data.settings;
  const [editing, setEditing] = useState(!reach_cm);
  const [reach, setReach] = useState(reach_cm ? plain(reach_cm) : "");
  const [target, setTarget] = useState(plain(target_cm));
  const jumps = [bestTest(data.tests, "vertical"), bestTest(data.tests, "approach")];
  const best = Math.max(0, ...jumps.map((j) => j?.value ?? 0));
  const touch = reach_cm && best ? reach_cm + best : null;
  const gap = touch ? target_cm - touch : null;

  const low = Math.min(reach_cm ?? 230, target_cm, RIM) - 12, high = Math.max(RIM, target_cm, touch ?? 0) + 22;
  const y = (cm: number) => 150 - ((cm - low) / (high - low)) * 142;
  const close = touch !== null && Math.abs(touch - RIM) <= 8;
  // Side by side in height, the rim's label goes above its line and the jump's below.
  const mark = (cm: number, text: string, kind: string, shift = 0) => (
    <g data-mark={kind}>
      <line x1="64" x2="196" y1={y(cm)} y2={y(cm)} />
      <text x="202" y={y(cm) + 4 + shift}>{`${text}, ${plain(cm, 0)} cm`}</text>
    </g>
  );

  return (
    <Block
      title={gap === null ? "How high you touch" : gap <= 0 ? "You're there" : `${plain(gap, 0)} cm to go`}
      note={
        !editing && (
          <button type="button" className="fit-link" onClick={() => setEditing(true)}>
            Change reach or target
          </button>
        )
      }
    >
      {editing && (
        <form
          className="fit-inline"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await act("body", "PUT", { reach_cm: reach, target_cm: target })) setEditing(false);
          }}
        >
          <span>Standing reach, one arm up</span>
          <NumberField wide label="Standing reach" value={reach} onChange={setReach} unit="cm" placeholder="235" />
          <span>What you want to touch</span>
          <NumberField wide label="Target height" value={target} onChange={setTarget} unit="cm" />
          <button className="fit-btn" data-quiet="" disabled={!reach || !target}>
            Save
          </button>
        </form>
      )}
      {reach_cm && (
        <svg className="fit-rim" viewBox="0 0 330 160" role="img" aria-label={touch ? `Your best jump touches ${plain(touch, 0)} cm. The rim is at ${RIM} cm.` : `Your standing reach is ${plain(reach_cm, 0)} cm. The rim is at ${RIM} cm.`}>
          <path className="fit-rim-post" d={`M22 160V${y(RIM) - 14}h12`} />
          <path className="fit-rim-net" d={`M36 ${y(RIM)}l5 18h14l5-18M41 ${y(RIM) + 18}l14-18M55 ${y(RIM) + 18}L41 ${y(RIM)}`} />
          <path className="fit-rim-ring" d={`M34 ${y(RIM)}h28`} />
          {touch && <rect x="116" width="28" y={y(touch)} height={Math.max(0, y(reach_cm) - y(touch))} />}
          {mark(reach_cm, "Reach", "reach")}
          {touch && mark(touch, "You touch", "touch", close ? (touch > RIM ? -6 : 6) : 0)}
          {mark(RIM, "Rim", "rim", close && touch ? (touch > RIM ? 6 : -6) : 0)}
          {Math.abs(target_cm - RIM) > 5 && mark(target_cm, "Target", "target")}
        </svg>
      )}
      {reach_cm && !best && <p className="fit-empty">Add a jump below to see how close you get.</p>}
    </Block>
  );
}

function Tests() {
  const { data, act, play } = useApp();
  const [kind, setKind] = useState<TestKind>("vertical");
  const [value, setValue] = useState("");
  const [day, setDay] = useState(data.today);
  const test = TESTS[kind];
  const rows = data.tests.filter((t) => t.kind === kind);
  const best = bestTest(data.tests, kind);
  const last = rows.at(-1);
  return (
    <Block title="Jump and speed tests" note={best && `Best: ${plain(best.value, 2)} ${test.unit} on ${shortDay(best.day)}`}>
      <div className="fit-seg" role="group" aria-label="Test">
        {(Object.keys(TESTS) as TestKind[]).map((k) => (
          <button key={k} type="button" aria-pressed={k === kind} onClick={() => setKind(k)}>
            {TESTS[k].label}
          </button>
        ))}
      </div>
      <p className="fit-note">{test.how}</p>
      <LineChart label={test.label} unit={test.unit} digits={2} points={rows.map((t) => ({ day: t.day, value: t.value }))} />
      <form
        className="fit-inline"
        onSubmit={async (e) => {
          e.preventDefault();
          const res = await act("tests", "POST", { kind, value, day });
          if (!res) return;
          setValue("");
          play(res.best ? "dunk" : "jump");
        }}
      >
        <DateField className="fit-select" aria-label="Day" value={day} onChange={setDay} quick="back" required />
        <NumberField wide label={test.label} value={value} onChange={setValue} unit={test.unit} placeholder={last ? plain(last.value, 2) : "0"} />
        <button className="fit-btn" data-quiet="" disabled={!value}>
          Add result
        </button>
        {last && <Remove key={last.id} label={`Delete the result of ${shortDay(last.day)}`} onRemove={() => act(`tests?id=${last.id}`, "DELETE")} />}
      </form>
    </Block>
  );
}

function Lifts() {
  const { data } = useApp();
  const records = liftRecords(data.sets);
  const [open, setOpen] = useState<string | null>(null);
  const shown = records.find((r) => r.exercise === (open ?? records[0]?.exercise));
  return (
    <Block title="Records" note={records.length > 0 && "Estimated one-rep max"}>
      {shown ? (
        <>
          <LineChart label={`${shown.exercise}, estimated one-rep max`} unit="kg" digits={0} points={shown.days.map((d) => ({ day: d.day, value: d.max }))} />
          <ul className="fit-records">
            {records.map((r) => (
              <li key={r.exercise}>
                <button type="button" aria-pressed={r === shown} onClick={() => setOpen(r.exercise)}>
                  <span>{r.exercise}</span>
                  <small>{`${plain(r.best.kg)} kg × ${r.best.reps}, ${shortDay(r.best.day)}`}</small>
                  <b>{plain(r.best.max, 0)} kg</b>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="fit-empty">Tick a lift with its weight in Today and its record starts here.</p>
      )}
    </Block>
  );
}

function Volume() {
  const { data } = useApp();
  const from = weekStart(data.today);
  const now = setsByMuscle(data.sets, from, addDays(from, 6));
  const before = setsByMuscle(data.sets, addDays(from, -7), addDays(from, -1));
  const top = Math.max(10, ...now.map((m) => m.sets), ...before.map((m) => m.sets));
  return (
    <Block
      title="Sets this week"
      note={
        <span className="fit-key">
          <i /> This week <i data-last="" /> Last week
        </span>
      }
    >
      <ul className="fit-volume">
        {now.map((m, i) => (
          <li key={m.muscle} title={`${MUSCLES[m.muscle]}: ${m.sets} this week, ${before[i].sets} last week`}>
            <span>{MUSCLES[m.muscle]}</span>
            <div>
              <i style={{ width: `${(m.sets / top) * 100}%` }} />
              {before[i].sets > 0 && <u style={{ left: `${(before[i].sets / top) * 100}%` }} />}
            </div>
            <b>{m.sets}</b>
            <span className="adm-sr">{`, ${before[i].sets} last week`}</span>
          </li>
        ))}
      </ul>
    </Block>
  );
}

function Weight() {
  const { data, act } = useApp();
  const [day, setDay] = useState(data.today);
  const [kg, setKg] = useState("");
  const last = data.weights.at(-1);
  return (
    <Block title="Body weight" note={last && `${plain(last.kg)} kg on ${shortDay(last.day)}`}>
      <LineChart label="Body weight" unit="kg" points={data.weights.map((w) => ({ day: w.day, value: w.kg }))} />
      <form
        className="fit-inline"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act("body", "PUT", { day, kg })) setKg("");
        }}
      >
        <DateField className="fit-select" aria-label="Day" value={day} onChange={setDay} quick="back" required />
        <NumberField wide label="Body weight" value={kg} onChange={setKg} unit="kg" placeholder={last ? plain(last.kg) : "0"} />
        <button className="fit-btn" data-quiet="" disabled={!kg}>
          Save
        </button>
        {last && <Remove key={last.day} label={`Delete the weight of ${shortDay(last.day)}`} onRemove={() => act("body", "PUT", { day: last.day, kg: null })} />}
      </form>
    </Block>
  );
}
