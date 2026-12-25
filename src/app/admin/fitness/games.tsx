"use client";

// Pickup games: the box score, and what it averages to.

import { useState } from "react";
import { averages, FEELS, STAT_KEYS, STATS, type Game, type Stat } from "@/lib/fitness";
import { DateField } from "../fields";
import { Feel, Remove, shortDay, Stepper, useApp } from "./bits";

const LAST = 10;

export function Games() {
  const { data, act } = useApp();
  const { games } = data;
  const [editing, setEditing] = useState<Game | "new" | null>(games.length ? null : "new");
  const recent = games.slice(0, LAST);
  const avg = averages(recent);
  const decided = games.filter((g) => g.won !== null);
  const best = games.reduce<Game | null>((top, g) => (!top || g.points > top.points ? g : top), null);

  return (
    <>
      <header className="fit-head">
        <h2>Games</h2>
        {!editing && (
          <button type="button" className="fit-btn" onClick={() => setEditing("new")}>
            Add a game
          </button>
        )}
      </header>
      {editing && <GameForm key={editing === "new" ? "new" : editing.id} game={editing === "new" ? null : editing} close={() => setEditing(null)} first={!games.length} />}

      {games.length > 0 && (
        <>
          <dl className="fit-score">
            {STAT_KEYS.map((k) => (
              <div key={k}>
                <dt>{STATS[k]}</dt>
                <dd>{avg[k].toFixed(1)}</dd>
              </div>
            ))}
          </dl>
          <p className="fit-note">
            {recent.length === 1 ? "From one game." : `Averages of the last ${recent.length} games.`}
            {decided.length > 0 && ` ${decided.filter((g) => g.won).length} won, ${decided.filter((g) => !g.won).length} lost in all.`}
            {best && best.points > 0 && ` Most points: ${best.points} on ${shortDay(best.day)}.`}
          </p>
          <ul className="fit-games">
            {games.map((g) => (
              <li key={g.id}>
                <b data-won={g.won ?? undefined}>{g.won === null ? "–" : g.won ? "W" : "L"}</b>
                <span>
                  {shortDay(g.day)}
                  {g.feel && <small>{FEELS[g.feel - 1]}</small>}
                </span>
                <strong>{g.points} pts</strong>
                <span className="fit-game-line">
                  {(["rebounds", "assists", "steals", "blocks"] as Stat[]).filter((k) => g[k]).map((k) => `${g[k]} ${STATS[k].toLowerCase()}`).join(", ")}
                  {g.note && <em>{g.note}</em>}
                </span>
                <span className="fit-row">
                  <button type="button" className="fit-link" aria-label={`Edit the game of ${shortDay(g.day)}`} onClick={() => setEditing(g)}>
                    Edit
                  </button>
                  <Remove label={`Delete the game of ${shortDay(g.day)}`} onRemove={() => act(`games?id=${g.id}`, "DELETE", null, (d) => ({ ...d, games: d.games.filter((x) => x.id !== g.id) }))} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function GameForm({ game, close, first }: { game: Game | null; close: () => void; first: boolean }) {
  const { data, act, play } = useApp();
  const [day, setDay] = useState(game?.day ?? data.today);
  const [won, setWon] = useState(game?.won ?? null);
  const [feel, setFeel] = useState(game?.feel ?? null);
  const [note, setNote] = useState(game?.note ?? "");
  const [stats, setStats] = useState(() => Object.fromEntries(STAT_KEYS.map((k) => [k, game?.[k] ?? 0])) as Record<Stat, number>);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="fit-game-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const res = await act("games", "POST", { ...(game && { id: game.id }), day, won, feel, note, ...stats });
        setBusy(false);
        if (!res) return;
        close();
        if (!game) play(won ? "dunk" : "shot");
      }}
    >
      {first && <p className="fit-empty">Your first box score. Fill in what you remember; the rest can stay at zero.</p>}
      <div className="fit-row">
        <DateField className="fit-select" aria-label="Day of the game" value={day} onChange={setDay} quick="back" required />
        <div className="fit-seg" role="group" aria-label="Result">
          {([[true, "Won"], [false, "Lost"], [null, "No score kept"]] as const).map(([v, label]) => (
            <button key={label} type="button" aria-pressed={won === v} onClick={() => setWon(v)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="fit-steps">
        {STAT_KEYS.map((k) => (
          <Stepper key={k} label={STATS[k]} max={k === "points" ? 200 : 99} value={stats[k]} onChange={(n) => setStats({ ...stats, [k]: n })} />
        ))}
      </div>
      <Feel value={feel} onChange={setFeel} />
      <input className="fit-input" aria-label="Note" placeholder="What worked, what to work on" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
      <div className="fit-row">
        <button className="fit-btn" disabled={busy}>
          {busy ? "Saving…" : "Save game"}
        </button>
        {!first && (
          <button type="button" className="fit-btn" data-quiet="" onClick={close}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
