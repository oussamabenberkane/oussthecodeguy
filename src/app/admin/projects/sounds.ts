// What you hear while the timer runs: the song, on a loop, and the clip when a
// session ends. Kept outside React so the click on a timer button can start the
// sound itself, before the server answers. Nothing here may stop the timer from
// working, so every failure ends in silence or a message in the player.

export const SONG = { id: "xG80fGjHYxg", title: "Attack at the Sea" };
export const CLIP_URL = "/api/admin/work/clip";
export const VOLUME = "work-music-volume";
export const MUTED = "work-music-muted";
export const DEFAULT_VOLUME = 50;
const ENDED = "work-ended";

export interface Music {
  /** What the timer asks of this tab. */
  wanted: "off" | "playing" | "paused";
  /** What the YouTube player is doing about it. */
  player: "idle" | "loading" | "playing" | "stopped" | "blocked" | "failed";
  /** The timers that are on, as the server last described them. */
  timers: { id: string; paused: boolean }[];
  /** A timer button was just pressed and the server hasn't answered. */
  busy: boolean;
  /** Another tab is playing. */
  elsewhere: boolean;
}

export const QUIET: Music = { wanted: "off", player: "idle", timers: [], busy: false, elsewhere: false };

let music = QUIET;
const listeners = new Set<() => void>();
const set = (change: Partial<Music>) => {
  music = { ...music, ...change };
  listeners.forEach((l) => l());
};
export const currentMusic = () => music;
export function onMusic(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const wait = (ms: number) => new Promise<null>((done) => setTimeout(() => done(null), ms));

function loudness() {
  try {
    const volume = localStorage.getItem(VOLUME);
    return { volume: volume === null ? DEFAULT_VOLUME : Number(volume) || 0, muted: localStorage.getItem(MUTED) === "1" };
  } catch {
    return { volume: DEFAULT_VOLUME, muted: false };
  }
}

// ── the YouTube player ───────────────────────────────────────────────────────

interface YouTubePlayer {
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  mute(): void;
  unMute(): void;
  destroy(): void;
}
interface YouTubeApi {
  Player: new (slot: HTMLElement, options: object) => YouTubePlayer;
}
declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const LOAD_TIMEOUT = 15_000;
let host: HTMLElement | null = null;
let player: YouTubePlayer | null = null;
let building = false;
let api: Promise<YouTubeApi> | null = null;

/** Where the player goes. It lives in the admin layout, so it outlasts each page. */
export const holdPlayer = (element: HTMLElement | null) => void (host = element);

function loadApi() {
  return (api ??= new Promise<YouTubeApi>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      script.remove();
      api = null;
      reject(new Error("YouTube didn't load"));
    };
    document.head.append(script);
  }));
}

function fail() {
  building = false;
  try {
    player?.destroy();
  } catch {
    // Already gone.
  }
  player = null;
  host?.replaceChildren();
  set({ player: "failed" });
}

async function build() {
  if (building || !host) return;
  building = true;
  let settled = false;
  setTimeout(() => {
    if (!settled) fail();
  }, LOAD_TIMEOUT);
  try {
    const { Player } = await loadApi();
    if (!building || !host) return;
    const slot = document.createElement("div");
    host.replaceChildren(slot);
    const made = new Player(slot, {
      width: "100%",
      height: "100%",
      videoId: SONG.id,
      // A single video only loops as a playlist of itself.
      playerVars: { playsinline: 1, rel: 0, loop: 1, playlist: SONG.id, origin: location.origin },
      events: {
        onReady: () => {
          settled = true;
          if (!building) return;
          building = false;
          player = made;
          applyLoudness();
          drive();
        },
        onStateChange: (e: { data: number }) => changed(e.data),
        onAutoplayBlocked: () => set({ player: "blocked" }),
        onError: () => {
          settled = true;
          fail();
        },
      },
    });
  } catch {
    settled = true;
    fail();
  }
}

/** Brings the player in line with what is wanted. */
function drive() {
  try {
    if (music.wanted === "playing") {
      if (player) player.playVideo();
      else void build();
    } else if (music.wanted === "paused") player?.pauseVideo();
    else player?.stopVideo();
  } catch {
    fail();
  }
}

// YouTube's numbers for what a player is doing.
const FINISHED = 0;
const PLAYING = 1;
const PAUSED = 2;

function changed(state: number) {
  if (state === PLAYING) {
    // A pause or stop that arrived while it was still loading.
    if (music.wanted !== "playing") drive();
    else set({ player: "playing" });
  } else if (state === PAUSED) set({ player: "stopped" });
  else if (state === FINISHED && music.wanted === "playing") {
    player?.seekTo(0, true);
    player?.playVideo();
  }
}

/** Puts the stored volume and mute on whatever is sounding. */
export function applyLoudness() {
  const { volume, muted } = loudness();
  if (speaking) speaking.gain.gain.value = muted ? 0 : volume / 100;
  try {
    player?.setVolume(volume);
    if (muted) player?.mute();
    else player?.unMute();
  } catch {
    // The player went away; it reads them again when it comes back.
  }
}

function play() {
  hush();
  const fresh = music.wanted === "off";
  set({ wanted: "playing", elsewhere: false, player: music.player === "playing" ? "playing" : "loading" });
  tell("play");
  if (fresh) player?.seekTo(0, true);
  drive();
}

function pause() {
  tell("pause");
  if (music.wanted !== "playing") return;
  set({ wanted: "paused" });
  drive();
}

function stop() {
  tell("stop");
  silence();
}

function silence() {
  if (music.wanted === "off" && !music.elsewhere) return;
  set({ wanted: "off", elsewhere: false, player: "idle" });
  drive();
}

/** The "Play music" button, for a timer that was already on when the page loaded. */
export function playMusic() {
  prepare();
  play();
}

// ── one tab at a time ────────────────────────────────────────────────────────

/** `{over}` hands the end of that session to the tab that has the sound. */
type Word = "play" | "pause" | "stop" | "who" | "changed" | { over: string };
let channel: BroadcastChannel | null = null;
const tell = (word: Word) => {
  try {
    channel?.postMessage(word);
  } catch {
    // Closed: there is nobody to tell.
  }
};

/** Listens to the admin's other tabs. `refresh` runs when one of them changed the timer. */
export function joinTabs(refresh: () => void) {
  if (!("BroadcastChannel" in window)) return () => {};
  const mine = (channel = new BroadcastChannel("work-music"));
  mine.onmessage = ({ data }: MessageEvent<Word>) => {
    if (data === "play") {
      set({ wanted: "off", player: "idle", elsewhere: true });
      drive();
    } else if (data === "pause") {
      set({ elsewhere: false });
      if (music.wanted === "playing") {
        set({ wanted: "paused" });
        drive();
      }
    } else if (data === "stop") silence();
    else if (data === "who" && music.wanted === "playing") tell("play");
    else if (data === "changed") refresh();
    else if (typeof data === "object" && music.wanted !== "off") {
      if (!otherRuns(data.over)) silence();
      void announce(data.over, false);
    }
  };
  const leave = () => {
    if (music.wanted === "playing") tell("stop");
  };
  window.addEventListener("pagehide", leave);
  tell("who");
  return () => {
    window.removeEventListener("pagehide", leave);
    mine.close();
    if (channel === mine) channel = null;
  };
}

/** True for the first tab that asks about this session, so it is only announced once. */
async function first(session: string): Promise<boolean> {
  const claim = () => {
    if (localStorage.getItem(ENDED) === session) return false;
    localStorage.setItem(ENDED, session);
    return true;
  };
  try {
    return navigator.locks ? await navigator.locks.request(ENDED, claim) : claim();
  } catch {
    return true;
  }
}

// ── the clip and the chime ───────────────────────────────────────────────────

let audio: AudioContext | null = null;
let clip: Promise<AudioBuffer | null> | null = null;
let speaking: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

/** The audio output, or null while the browser still waits for a click. */
async function output(): Promise<AudioContext | null> {
  audio ??= new AudioContext();
  if (audio.state !== "running") await Promise.race([audio.resume().catch(() => {}), wait(400)]);
  return audio.state === "running" ? audio : null;
}

async function loadClip(): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(CLIP_URL);
    if (res.status !== 200) return null;
    audio ??= new AudioContext();
    return await audio.decodeAudioData(await res.arrayBuffer());
  } catch {
    return null;
  }
}
const theClip = () =>
  (clip ??= loadClip().then((sound) => {
    if (!sound) clip = null; // ask again next time
    return sound;
  }));

/** After the file was replaced or removed. */
export const forgetClip = () => void (clip = null);

/** Browsers only allow sound after a click, so the click on a timer button prepares it. */
function prepare() {
  try {
    void output().catch(() => {});
    void theClip();
  } catch {
    // No sound in this browser.
  }
}

function hush() {
  try {
    speaking?.source.stop();
  } catch {
    // It had finished.
  }
  speaking = null;
}

function tones(context: AudioContext) {
  const at = context.currentTime;
  [660, 880].forEach((frequency, i) => {
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.0001, at + i * 0.22);
    volume.gain.exponentialRampToValueAtTime(0.18, at + i * 0.22 + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + i * 0.22 + 0.6);
    tone.connect(volume).connect(context.destination);
    tone.start(at + i * 0.22);
    tone.stop(at + i * 0.22 + 0.65);
  });
}

/** The end of a break. */
export async function chime() {
  try {
    const context = await output();
    if (context) tones(context);
  } catch {
    // No sound here; the page still says it.
  }
}

/** Plays the clip, or the chime until there is one. Says whether it was the clip. */
export async function playClip(): Promise<boolean> {
  const context = await output();
  if (!context) return false;
  const sound = await Promise.race([theClip(), wait(1500)]);
  if (loudness().muted) return !!sound;
  if (!sound) {
    tones(context);
    return false;
  }
  hush();
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = sound;
  gain.gain.value = loudness().volume / 100;
  source.connect(gain).connect(context.destination);
  source.start();
  speaking = { source, gain };
  return true;
}

async function announce(session: string, leaveToOther: boolean) {
  try {
    // A tab that can't make a sound leaves it to one that can.
    if (!(await output())) return;
    if (leaveToOther) await wait(1500);
    if (await first(session)) await playClip();
  } catch {
    // The page still shows that it ended.
  }
}

// ── following the timers ─────────────────────────────────────────────────────
// The song plays while any timer runs.

/** Whether a timer other than this one is running. */
const otherRuns = (session: string) => music.timers.some((t) => t.id !== session && !t.paused);

/** A focus round reached its end by itself. */
export function roundOver(session: string) {
  const { elsewhere } = music;
  if (elsewhere) tell({ over: session });
  else if (!otherRuns(session)) stop();
  // The other tab goes first; this one steps in if it has gone.
  void announce(session, elsewhere);
}

/**
 * Reacts to a timer button at the moment it is pressed. Call what it returns with
 * how the server took it: a refused action puts the sound back as it was.
 */
export function follow(action: unknown, session: unknown, quiet: boolean): (ok: boolean) => void {
  if (!["start", "resume", "pause", "finish", "discard", "stopAll"].includes(String(action))) return () => {};
  const id = String(session);
  const all = action === "stopAll";
  const ends = all || action === "finish" || action === "discard";
  const carriesOn = !all && otherRuns(id);
  const before = music.wanted;
  try {
    set({ busy: true });
    if (!quiet) prepare();
    if (action === "start" || action === "resume") play();
    else if (!carriesOn) pause();
  } catch {
    // Carry on in silence.
  }
  return (ok) => {
    try {
      set({ busy: false });
      if (!ok) {
        if (before === "playing") play();
        else if (before === "paused") pause();
        else silence();
        return;
      }
      // Only what quietens is noted ahead of the server, so that a page fetched
      // before the click can't silence a timer that was just started.
      if (ends) {
        const ended = all ? (music.timers[0]?.id ?? "") : id;
        if (!carriesOn) stop();
        set({ timers: all ? [] : music.timers.filter((t) => t.id !== id) });
        if (action !== "discard" && !quiet) void announce(ended, false);
        else if (action === "discard") void first(id);
      } else if (action === "pause") {
        set({ timers: music.timers.map((t) => (t.id === id ? { ...t, paused: true } : t)) });
      }
      tell("changed");
    } catch {
      // Carry on in silence.
    }
  };
}

/** What each page says about the timers. They may have been changed on another device. */
export function timerIs(next: Music["timers"]) {
  const was = music.timers;
  const same = was.length === next.length && was.every((t, i) => t.id === next[i].id && t.paused === next[i].paused);
  if (same) return;
  set({ timers: next });
  if (music.busy) return;
  if (was.length && !next.length) silence();
  else if (was.some((t) => !t.paused) && next.every((t) => t.paused) && music.wanted === "playing") {
    set({ wanted: "paused" });
    drive();
  }
}
