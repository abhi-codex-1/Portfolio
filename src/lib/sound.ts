// Every sound is made here in the browser; there are no audio files.
let ctx: AudioContext | null = null;
let on = false;

export function setSound(value: boolean) {
  on = value;
  if (on) { ctx ??= new AudioContext(); ctx.resume(); }
}

function noise(ctx: AudioContext, at: number, length: number, level: number, cutoff: number) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp((-6 * i) / data.length);
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = buffer;
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  gain.gain.value = level;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(at);
}

function tone(ctx: AudioContext, at: number, from: number, to: number, length: number, level: number) {
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(level, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + length);
}

export type SoundName = 'boom' | 'key';

export function play(kind: SoundName, level = 1) {
  if (!on || !ctx) return;
  const t = ctx.currentTime;
  if (kind === 'boom') { tone(ctx, t, 130, 38, 0.9, 0.7); noise(ctx, t, 0.8, 0.5, 900); }
  else { tone(ctx, t, 190, 120, 0.07, 0.3 * level); noise(ctx, t, 0.05, 0.45 * level, 3800); }
}
