import { seededRandom } from '../game/random';
import { HIT, VOLLEY } from '../scene/blaster/times';
import { SCALE } from './chime';
import { sound } from './context';

/** The sounds of the arcade machine: plain waves, as its kind made them. */
type Blip = {
  shape: OscillatorType;
  /** Pitch at the start and the end, in hertz. */
  from: number;
  to?: number;
  seconds: number;
  volume: number;
  at?: number;
};

function blip({ shape, from, to = from, seconds, volume, at = 0 }: Blip): void {
  const context = sound();
  const now = context.currentTime + at;
  const tone = context.createOscillator();
  const soft = context.createBiquadFilter();
  const envelope = context.createGain();
  tone.type = shape;
  tone.frequency.setValueAtTime(from, now);
  tone.frequency.exponentialRampToValueAtTime(to, now + seconds);
  // Without the sharpest edge, which hurts from a small loudspeaker.
  soft.type = 'lowpass';
  soft.frequency.value = 3200;
  envelope.gain.setValueAtTime(0, now);
  envelope.gain.linearRampToValueAtTime(volume, now + 0.006);
  envelope.gain.setValueAtTime(volume, now + seconds * 0.5);
  envelope.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  tone.connect(soft).connect(envelope).connect(context.destination);
  tone.start(now);
  tone.stop(now + seconds + 0.02);
}

const LOW = 220;

const charged = (share: number) => LOW * 2 ** Math.min(Math.max(share, -1), 2);
/**
 * The blaster charges. What he has is a share of the gold number, and the pitch slides up from the
 * old share to the new. At exactly one it is an octave above where it began, so he can hear how
 * near he is, and when it is too much.
 */
export const charge = (before: number, after: number) =>
  blip({
    ...{ shape: 'square', from: charged(before), to: charged(after) },
    ...{ seconds: 0.2, volume: 0.07 },
  });

/** A shot at each rock in turn, then a larger one at the saucer, and three notes as it is hit. */
export function zap(rocks: number): void {
  for (let i = 0; i < rocks; i++) {
    const at = i * VOLLEY;
    blip({ shape: 'sawtooth', from: 2300 - 250 * i, to: 240, seconds: 0.15, volume: 0.08, at });
  }
  blip({ shape: 'sawtooth', from: 1500, to: 90, seconds: 0.26, volume: 0.1, at: HIT - 0.17 });
  for (const [i, step] of [5, 7, 9].entries()) {
    const pitch = 2 * LOW * 2 ** ((SCALE[step] ?? 0) / 12);
    blip({ shape: 'square', from: pitch, seconds: 0.09, volume: 0.05, at: HIT + 0.05 + i * 0.075 });
  }
}

/** Two seconds of hiss, made once. */
let hiss: AudioBuffer | undefined;
/** Something blows up: hiss that turns dull, over a deep thump. The larger, the longer and lower. */
export function boom(size: number): void {
  const context = sound();
  const now = context.currentTime;
  if (!hiss) {
    hiss = context.createBuffer(1, 2 * context.sampleRate, context.sampleRate);
    const random = seededRandom(1977);
    hiss.getChannelData(0).forEach((_, i, all) => {
      all[i] = 2 * random() - 1;
    });
  }
  const seconds = 0.45 + 0.95 * size;
  const noise = context.createBufferSource();
  noise.buffer = hiss;
  noise.loop = true;
  const dull = context.createBiquadFilter();
  dull.type = 'lowpass';
  dull.frequency.setValueAtTime(2600 - 900 * size, now);
  dull.frequency.exponentialRampToValueAtTime(110, now + seconds);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0, now);
  envelope.gain.linearRampToValueAtTime(0.13 + 0.1 * size, now + 0.008);
  envelope.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  noise.connect(dull).connect(envelope).connect(context.destination);
  noise.start(now, 1.5 * size);
  noise.stop(now + seconds + 0.02);
  blip({
    ...{ shape: 'sine', from: 150 - 50 * size, to: 38 },
    ...{ seconds: 0.25 + 0.35 * size, volume: 0.16 + 0.1 * size },
  });
}

/** Too much, or too little: it winds down. */
export function overheated(): void {
  for (const from of [300, 309]) {
    blip({ shape: 'square', from, to: from * 0.3, seconds: 0.42, volume: 0.055, at: 0.18 });
  }
}

/** A mouse is startled. */
export function squeak(): void {
  for (const at of [0, 0.11]) {
    blip({ shape: 'sine', from: 1500, to: 2500, seconds: 0.08, volume: 0.09, at });
  }
}

/** The ship is a cat, and somebody has stroked it. */
export function purr(): void {
  for (let i = 0; i < 14; i++) {
    const volume = 0.13 * Math.sin((Math.PI * (i + 1)) / 15);
    blip({ shape: 'sawtooth', from: 120, to: 78, seconds: 0.04, volume, at: i * 0.05 });
  }
}

/** Stardust, where nothing was. */
export function twinkle(): void {
  for (const [i, step] of [7, 9].entries()) {
    const pitch = 4 * LOW * 2 ** ((SCALE[step] ?? 0) / 12);
    blip({ shape: 'sine', from: pitch, seconds: 0.12, volume: 0.045, at: i * 0.06 });
  }
}

/** The march of the mice: four low notes, over and over. */
const MARCH = [98, 87.3, 77.8, 73.4];
export const march = (step: number, volume: number) =>
  blip({
    ...{ shape: 'triangle', from: MARCH[step % MARCH.length] ?? 98 },
    ...{ seconds: 0.13, volume: 0.16 * volume },
  });

/** The machine starts, and a wave is over. */
export function jingle(): void {
  for (const [i, step] of [0, 2, 3, 5, 3, 5, 7].entries()) {
    const pitch = 2 * LOW * 2 ** ((SCALE[step] ?? 0) / 12);
    blip({ shape: 'square', from: pitch, seconds: 0.1, volume: 0.05, at: i * 0.085 });
  }
}
