import { sound } from './context';

/** Steps of a major pentatonic scale, in semitones. Any two of these notes sound well together. */
export const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const LOWEST_NOTE_HZ = 261.63;

/** Play one soft bell note. */
export function chime(step: number, volume = 0.22, delay = 0, into?: AudioNode): void {
  const context = sound();
  const semitones = SCALE[Math.min(Math.max(step, 0), SCALE.length - 1)] ?? 0;
  const pitch = LOWEST_NOTE_HZ * 2 ** (semitones / 12);
  const now = context.currentTime + delay;

  // A bell is a main tone plus quieter, faster-fading higher ones.
  for (const [ratio, loudness, seconds] of [
    [1, 1, 1.6],
    [2, 0.35, 0.9],
    [3.01, 0.12, 0.45],
  ] as const) {
    const tone = context.createOscillator();
    const envelope = context.createGain();
    tone.frequency.value = pitch * ratio;
    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(volume * loudness, now + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    tone.connect(envelope).connect(into ?? context.destination);
    tone.start(now);
    tone.stop(now + seconds);
  }
}

/** A rising run of notes for a nucleus that fused. */
export function fanfare(): void {
  [0, 2, 3, 5, 7].forEach((step, i) => {
    chime(step, 0.2, i * 0.09);
  });
}

/** Two gentle falling notes: not yet, and nothing is wrong. */
export function notYet(): void {
  chime(2, 0.13);
  chime(1, 0.13, 0.16);
}

/** A soft knock, like a wooden clock, that is no note of the tune. */
function tick(delay: number, into: AudioNode): void {
  const context = sound();
  const now = context.currentTime + delay;
  const tone = context.createOscillator();
  const envelope = context.createGain();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(1500, now);
  tone.frequency.exponentialRampToValueAtTime(700, now + 0.03);
  envelope.gain.setValueAtTime(0, now);
  envelope.gain.linearRampToValueAtTime(0.05, now + 0.002);
  envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
  tone.connect(envelope).connect(into);
  tone.start(now);
  tone.stop(now + 0.06);
}

/** Bells, each `at` its own second, over ticks if there are any. Returns a way to stop. */
export function song(bells: { note: number; at: number }[], ticks: number[] = []): () => void {
  const context = sound();
  const all = context.createGain();
  all.connect(context.destination);
  for (const { note, at } of bells) chime(note, 0.26, at, all);
  for (const at of ticks) tick(at, all);
  return () => all.gain.setTargetAtTime(0, context.currentTime, 0.04);
}
