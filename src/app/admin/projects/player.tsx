"use client";

// The song's player, on every admin page while the timer runs. It sits in the
// admin layout: inside a page it would be rebuilt, and restart, on each visit.
// YouTube asks for a visible player of at least 200 by 200.

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import {
  applyLoudness,
  currentMusic,
  DEFAULT_VOLUME,
  holdPlayer,
  joinTabs,
  MUTED,
  onMusic,
  playMusic,
  QUIET,
  SONG,
  VOLUME,
  type Music,
} from "./sounds";
import { useStored } from "./timer";

function says({ wanted, player, elsewhere }: Music): string {
  if (elsewhere) return "Playing in another tab";
  if (wanted === "off") return "The timer is on";
  if (player === "failed") return "YouTube couldn’t play it. The timer still runs.";
  if (wanted === "paused") return "Paused";
  if (player === "blocked") return "Your browser blocked the sound";
  if (player === "stopped") return "Paused in the player";
  return player === "playing" ? "Playing" : "Loading…";
}

export function MusicPlayer() {
  const music = useSyncExternalStore(onMusic, currentMusic, () => QUIET);
  const [storedVolume, setVolume] = useStored(VOLUME);
  const [storedMute, setMute] = useStored(MUTED);
  const [docked, setDocked] = useStored("work-music-docked");
  const router = useRouter();
  const muted = storedMute === "1";

  useEffect(() => joinTabs(() => router.refresh()), [router]);
  useEffect(applyLoudness, [storedVolume, storedMute]);

  const { wanted, player, timer, busy } = music;
  const running = !!timer && !timer.paused && !busy;
  const sounding = wanted === "playing" && (player === "playing" || player === "loading");
  const offer = running && !sounding;
  const open = wanted !== "off";

  return (
    <aside className="mp" aria-label="Music" hidden={!open && !offer} data-open={open || undefined} data-docked={docked ?? undefined}>
      <div className="mp-screen" ref={holdPlayer} hidden={!open || player === "failed"} />
      <div className="mp-bar">
        <p>
          <strong>{SONG.title}</strong>
          <span role="status">{says(music)}</span>
        </p>
        {offer && (
          <button type="button" className="adm-btn" onClick={playMusic}>
            {player === "failed" ? "Try again" : "Play music"}
          </button>
        )}
        <div className="mp-sound">
          <button
            type="button"
            className="adm-btn"
            aria-pressed={muted}
            aria-label="Mute"
            title={muted ? "Turn the sound on" : "Mute"}
            onClick={() => setMute(muted ? null : "1")}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={muted ? "M4 9.5h3.5L12 6v12l-4.5-3.5H4zM16 9.5l5 5M21 9.5l-5 5" : "M4 9.5h3.5L12 6v12l-4.5-3.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"} />
            </svg>
          </button>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            aria-label="Volume"
            value={storedVolume ?? DEFAULT_VOLUME}
            onChange={(e) => {
              setVolume(e.target.value);
              if (muted) setMute(null);
            }}
          />
        </div>
        {open && (
          <button type="button" className="adm-btn mp-dock" data-quiet="" onClick={() => setDocked(docked ? null : "1")}>
            {docked ? "Keep in the corner" : "Move below the page"}
          </button>
        )}
      </div>
    </aside>
  );
}
