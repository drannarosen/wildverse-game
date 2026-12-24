import type { Line } from '../content/line';
import { sound, soundIsOn } from './context';
import { soundFile } from './files';

let queue: Line[] = [];
let saying: Line | null = null;
/** Grows whenever a speaker is interrupted, so that a line still loading knows not to start. */
let turn = 0;
let stopNow: (() => void) | undefined;

const listeners = new Set<() => void>();
function setSaying(line: Line | null) {
  saying = line;
  for (const listener of listeners) listener();
}

/** For React: which line is being spoken, or null. */
export const watchVoice = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const nowSaying = () => saying;

let meter: AnalyserNode | undefined;
const wave = new Float32Array(1024);
/** As loud as speech gets. record.py makes every line equally loud, 20 dB below the limit on average. */
const LOUD = 0.2;

/** How loud the voice is at this moment, from 0 to 1, to move a mouth. */
export function loudness(): number {
  if (!meter || saying === null) return 0;
  meter.getFloatTimeDomainData(wave);
  const power = wave.reduce((sum, x) => sum + x * x, 0) / wave.length;
  return Math.min(Math.sqrt(power) / LOUD, 1);
}

/** Do this once nobody is speaking, though never before this returns. It returns a way to stop. */
export function whenQuiet(then: () => void): () => void {
  let waiting = true;
  const look = () => {
    if (!waiting || saying !== null) return;
    stop();
    then();
  };
  const forget = watchVoice(look);
  const stop = () => {
    waiting = false;
    forget();
  };
  queueMicrotask(look);
  return stop;
}

const nameOf = ({ who, id }: Line) => `${who}/${id}`;

/** Fetch these ahead, so that a line starts at once. */
export const loadLines = (lines: Line[]) => {
  for (const line of lines) soundFile(nameOf(line)).catch(() => undefined);
};

/** Say these now, in place of anything being said. `wait` lets a sound effect go first. */
export function speak(lines: Line[], wait = 0): void {
  // Whoever is speaking stops quickly but softly, without a click.
  turn += 1;
  stopNow?.();
  queue = [...lines];
  void sayNext(wait);
}

/** Say these once whoever is speaking has finished. Silent until a touch allows sound. */
export function speakNext(lines: Line[]): void {
  if (!soundIsOn() || lines.at(-1)?.id === (queue.at(-1) ?? saying)?.id) return;
  queue.push(...lines);
  if (saying === null) void sayNext();
}

async function sayNext(wait = 0): Promise<void> {
  const line = queue.shift();
  if (!line) return setSaying(null);
  const mine = turn;
  setSaying(line);
  try {
    const context = sound();
    // Decoding empties the buffer it is given, so give it a copy.
    const audio = await context.decodeAudioData((await soundFile(nameOf(line), true)).slice(0));
    if (mine !== turn) return;
    const source = context.createBufferSource();
    const volume = context.createGain();
    source.buffer = audio;
    if (!meter) {
      meter = context.createAnalyser();
      meter.fftSize = wave.length;
      meter.connect(context.destination);
    }
    source.connect(volume).connect(meter);
    source.onended = () => {
      if (mine === turn) void sayNext();
    };
    stopNow = () => {
      volume.gain.setTargetAtTime(0, context.currentTime, 0.02);
      source.stop(context.currentTime + 0.12);
    };
    source.start(context.currentTime + wait);
  } catch (problem) {
    // The words are still on the screen, so the game goes on.
    console.error(problem);
    if (mine === turn) void sayNext();
  }
}
