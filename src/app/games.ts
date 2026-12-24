import { chime, notYet, SCALE, song } from '../audio/chime';
import { speak } from '../audio/voice';
import { flyToBells, lineAboutRing, linesForBells, listen } from '../content/bellLines';
import { bellKind } from '../content/bells';
import { askAbout, flyToWorlds, lineAboutLaps, linesForWorlds } from '../content/lapLines';
import { askAboutClimb, flyToMars, lineAboutClimb, linesForMars } from '../content/marsLines';
import {
  askAboutCall,
  flyToPod,
  lineAboutCall,
  linesForPod,
  listenToPod,
  nameOf,
} from '../content/signalLines';
import { worldFor } from '../content/worlds';
import { bellsStep, bellTryAt, lapSeconds, ringsAt } from '../game/bells';
import {
  type Climb,
  type ClimbEvent,
  climbOf,
  flightSeconds as climbSeconds,
  heightTryAt,
  marsStep,
  ringing as notesOf,
  RULERS,
} from '../game/heights';
import { flightSeconds, lapsTryAt, ringing, secondsAt, worldsStep } from '../game/laps';
import {
  bellsAround,
  type Laps,
  type LapsEvent,
  type Ring,
  type RingEvent,
  ringStep,
} from '../game/rhythm';
import { type Call, type CallEvent, signalStep, soundTryAt } from '../game/sounds';
import type { Game } from './useVisit';

/** The higher the ship, the higher the note, from one end of the ruler to the other. */
const noteAt = ({ problem }: Climb, height: number) => {
  const { low, high } = RULERS[problem.place];
  return Math.round(((height - low) / (high - low)) * (SCALE.length - 1));
};

export const bellGame: Game<Ring, RingEvent> = {
  step: bellsStep,
  lines: linesForBells,
  flyTo: flyToBells,
  listen,
  ask: (ring) => [lineAboutRing({ ...ring, outcome: 'choosing' }, 0)],
  about: lineAboutRing,
  tryAt: bellTryAt,
  play: (ring) => {
    const around = bellsAround(ring);
    const bells = around.flatMap((bell, place) =>
      bell === null ? [] : [{ note: bellKind(bell).note, at: ringsAt(place) }],
    );
    return { seconds: lapSeconds(around.length), hush: song(bells) };
  },
  touch: (event, before, after) => {
    if (event.type === 'takeBack') chime(1, 0.1);
    if (event.type !== 'hang' || !before) return;
    const hung = after?.hung.join() !== ringStep(before, { type: 'settle' }).hung.join();
    if (hung) chime(bellKind(event.bell).note);
    else notYet();
  },
};

export const lapGame: Game<Laps, LapsEvent> = {
  step: worldsStep,
  lines: linesForWorlds,
  flyTo: flyToWorlds,
  ask: askAbout,
  about: lineAboutLaps,
  tryAt: lapsTryAt,
  play: (laps) => {
    const seconds = flightSeconds(laps);
    const bells = ringing(laps).map(({ world, beat }) => ({
      note: worldFor(laps.problem.every[world] ?? 0).note,
      at: secondsAt(beat),
    }));
    const last = Math.max(0, ...ringing(laps).map(({ beat }) => beat));
    // A soft tick on every beat, so the beats between the bells can be counted too.
    const ticks = Array.from({ length: last + 1 }, (_, beat) => secondsAt(beat));
    return { seconds, hush: song(bells, ticks) };
  },
  touch: (event, before, after) => {
    if (event.type === 'takeBack') chime(1, 0.1);
    if (event.type !== 'lap' || !before || !after) return;
    if (before.laps.join() === after.laps.join()) notYet();
    else chime(worldFor(before.problem.every[event.world] ?? 0).note);
  },
};

export const heightGame: Game<Climb, ClimbEvent> = {
  step: marsStep,
  lines: linesForMars,
  flyTo: flyToMars,
  ask: askAboutClimb,
  about: lineAboutClimb,
  tryAt: heightTryAt,
  play: (climb) => {
    const notes = notesOf(climb).map(({ at, height }) => ({ note: noteAt(climb, height), at }));
    return { seconds: climbSeconds(climb), hush: song(notes) };
  },
  touch: (event, before, after) => {
    if (event.type !== 'climb' || !before || !after) return;
    // At the end of the ruler it goes no farther, and says so with a softer sound.
    if (climbOf(before) === climbOf(after)) notYet();
    else chime(noteAt(after, after.problem.from + climbOf(after)));
  },
};

/** Three quick notes, as a radio makes when it opens, and then the word. */
const RADIO = [9, 11, 9].map((note, i) => ({ note, at: i * 0.09 }));
const RADIO_SECONDS = 0.5;

export const soundGame: Game<Call, CallEvent> = {
  step: signalStep,
  lines: linesForPod,
  flyTo: flyToPod,
  listen: listenToPod,
  ask: askAboutCall,
  about: lineAboutCall,
  tryAt: soundTryAt,
  // The word of the pod, and right after it his answer, so that he hears whether they fit.
  play: ({ problem, outcome, picked, tried }, sent) => {
    const answer = outcome === 'right' ? picked : outcome === 'other' ? tried.at(-1) : null;
    const said = sent && answer ? [problem.word, answer] : [problem.word];
    const quiet = song(RADIO);
    speak(said.map(nameOf), RADIO_SECONDS);
    return {
      seconds: RADIO_SECONDS,
      hush: () => {
        quiet();
        speak([]);
      },
    };
  },
  touch: (event) => {
    if (event.type === 'pick') speak([nameOf(event.word)]);
  },
};
