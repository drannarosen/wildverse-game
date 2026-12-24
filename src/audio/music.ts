import { type Layer, layerNames, type MusicChoice } from '../game/music';
import { sound, whenSoundIsOn } from './context';
import { soundFile } from './files';
import { nowSaying, watchVoice } from './voice';

/** One turn of a layer starts this far into its file. See art/music/compose.py. */
const BEFORE = 0.5;
/** Files hold this much more than a whole turn, and a turn is 8 or 16 bars of 4 beats. */
const EXTRA = 1.5;
const EIGHT_BARS = (8 * 4 * 60) / 72;

/** The whole song is stored as loud as the crew speaks, so these are decibels below speech. */
const below = (decibels: number) => 10 ** (-decibels / 20);
const PLAYING = below(8);
/** WCAG 1.4.7 asks for background sound at least 20 dB below speech. */
const UNDER_SPEECH = below(20);
/** Ten decibels less sounds about half as loud. */
const CHOSEN: Record<MusicChoice, number> = { full: 1, soft: below(10), off: 0 };

/** Seconds for most of a change to happen: a new layer, making way for speech, coming back. */
const JOIN = 0.8;
const MAKE_WAY = 0.12;
const COME_BACK = 0.7;
const TURN = 0.08;

const volumes = new Map<Layer, GainNode>();
let wanted: Layer[] = [];
let chosen: MusicChoice = 'full';
let output: GainNode | undefined;

/** Fetch the song ahead. It begins by itself once a touch has switched the sound on. */
export function loadMusic(): void {
  for (const name of layerNames) soundFile(`music/${name}`).catch(() => undefined);
  // Without music the game still plays.
  whenSoundIsOn(() => begin().catch(console.error));
}

/** Which layers should be heard now. The others keep playing silently, so all stay in step. */
export function hearLayers(names: Layer[]): void {
  wanted = names;
  for (const [name, volume] of volumes) {
    volume.gain.setTargetAtTime(names.includes(name) ? 1 : 0, sound().currentTime, JOIN);
  }
}

/** How loud a grown-up wants the music. */
export function chooseMusic(choice: MusicChoice): void {
  chosen = choice;
  output?.gain.setTargetAtTime(CHOSEN[choice], sound().currentTime, TURN);
}

async function begin(): Promise<void> {
  const context = sound();
  const song = await Promise.all(
    layerNames.map(async (name) => {
      // Decoding empties the buffer it is given. While developing, this runs twice, so it gets a copy.
      return {
        name,
        audio: await context.decodeAudioData((await soundFile(`music/${name}`)).slice(0)),
      };
    }),
  );

  const all = context.createGain();
  all.gain.value = nowSaying() ? UNDER_SPEECH : PLAYING;
  output = context.createGain();
  output.gain.value = CHOSEN[chosen];
  output.connect(context.destination);
  const start = context.currentTime + 0.1;
  for (const { name, audio } of song) {
    const source = context.createBufferSource();
    const volume = context.createGain();
    source.buffer = audio;
    source.loop = true;
    source.loopStart = BEFORE;
    source.loopEnd = BEFORE + Math.round((audio.duration - EXTRA) / EIGHT_BARS) * EIGHT_BARS;
    volume.gain.value = 0;
    source.connect(volume).connect(all);
    source.start(start, BEFORE);
    volumes.set(name, volume);
  }
  all.connect(output);
  hearLayers(wanted);
  watchVoice(() => {
    const talking = nowSaying() !== null;
    const level = talking ? UNDER_SPEECH : PLAYING;
    all.gain.setTargetAtTime(level, context.currentTime, talking ? MAKE_WAY : COME_BACK);
  });
}
