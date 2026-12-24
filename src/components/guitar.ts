/** A small plucked guitar (Karplus-Strong), tuned to an open G chord. */
const notes = [98, 123.47, 146.83, 196, 246.94, 392];

export function createGuitar() {
  let audio: AudioContext | null = null;
  const plucks: AudioBuffer[] = [];
  const string = (ctx: AudioContext, i: number) => {
    if (plucks[i]) return plucks[i];
    const rate = ctx.sampleRate, period = Math.round(rate / notes[i]);
    const buffer = ctx.createBuffer(1, rate * 2, rate), out = buffer.getChannelData(0);
    let soft = 0;
    for (let k = 0; k < period; k++) out[k] = soft = soft * 0.5 + (Math.random() - 0.5);
    for (let k = period; k < out.length; k++) out[k] = 0.4985 * (out[k - period] + out[k - period + (k > period ? -1 : 0)]);
    for (let k = 0; k < rate * 0.3; k++) out[out.length - 1 - k] *= k / (rate * 0.3);
    return (plucks[i] = buffer);
  };
  return {
    pluck: (i: number) => {
      audio ??= new AudioContext();
      // Browsers keep it silent until the page has been clicked; don't let notes pile up.
      if (audio.state !== "running") { void audio.resume().catch(() => {}); return; }
      const source = audio.createBufferSource(), volume = audio.createGain();
      source.buffer = string(audio, i);
      volume.gain.value = 0.22;
      source.connect(volume).connect(audio.destination);
      source.start();
    },
    close: () => { void audio?.close().catch(() => {}); audio = null; },
  };
}
