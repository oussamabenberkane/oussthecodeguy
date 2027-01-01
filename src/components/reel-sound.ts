// The reel's music as an endless loop. A <video loop> leaves a gap every time it
// starts over, so the page plays the music by itself, to the sample: the file holds
// half a second of its own end before the start and of its start after the end, and
// the 22 seconds between repeat. The pictures follow this clock.

import { REEL_SECONDS, reelMusic } from "@/lib/reel";

const PAD = 0.5;
const FADE = 0.25;

let ctx: AudioContext | undefined;
let gain: GainNode;
let music: AudioBuffer | undefined;
let source: AudioBufferSourceNode | undefined;
let begun = 0; // where the loop's second 0 would be on the context's clock

const turn = (t: number) => ((t % REEL_SECONDS) + REEL_SECONDS) % REEL_SECONDS;

/** Call it in a click when there is one: browsers allow no sound before that. */
export function wakeReelSound(onChange?: () => void) {
  if (!ctx) {
    try {
      ctx = new AudioContext();
    } catch {
      return; // no sound on this device
    }
    gain = ctx.createGain();
    gain.connect(ctx.destination);
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback"; // also heard with an iPhone's ringer off
    const into = ctx;
    void fetch(reelMusic)
      .then((res) => res.arrayBuffer())
      .then((data) => into.decodeAudioData(data))
      .then((buffer) => (music = buffer))
      .catch(() => {});
  }
  if (onChange) ctx.onstatechange = onChange;
  if (ctx.state !== "running") void ctx.resume().catch(() => {});
}

export const reelSoundRuns = () => ctx?.state === "running";

function stop() {
  if (!ctx || !source) return;
  const old = source;
  source = undefined;
  gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 4);
  old.stop(ctx.currentTime + FADE);
}

function start(at: number) {
  if (!ctx || !music) return;
  source?.stop();
  source = ctx.createBufferSource();
  source.buffer = music;
  source.loop = true;
  source.loopStart = PAD;
  source.loopEnd = PAD + REEL_SECONDS;
  source.connect(gain);
  source.start(0, PAD + turn(at));
  begun = ctx.currentTime - turn(at);
  gain.gain.cancelScheduledValues(ctx.currentTime);
  gain.gain.setTargetAtTime(1, ctx.currentTime, FADE / 4);
}

/**
 * Keeps music and pictures together; called on every frame. Returns the speed at
 * which the video should play to catch up or wait, which nobody can see.
 */
export function followReel(audible: boolean, at: number): number {
  if (!ctx || ctx.state !== "running" || !music) return 1;
  if (!audible) {
    stop();
    return 1;
  }
  if (!source) {
    start(at);
    return 1;
  }
  const heard = ctx.currentTime - (ctx.outputLatency || 0) - begun;
  const ahead = turn(at - heard + REEL_SECONDS / 2) - REEL_SECONDS / 2;
  if (Math.abs(ahead) > 0.35) {
    start(at); // someone chose another moment
    return 1;
  }
  return Math.abs(ahead) < 0.025 ? 1 : 1 - Math.max(-0.05, Math.min(0.05, ahead * 0.5));
}
