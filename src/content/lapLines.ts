import type { Worlds } from '../game/laps';
import type { PilotId } from '../game/mission';
import type { Laps, LapsProblem } from '../game/rhythm';
import { type Line, say } from './line';

/** What the crew says at TRAPPIST-1. */
const opening = [
  say(
    'worlds-call',
    'This is a small red star called TRAPPIST-1. Its worlds have lost the beat. Darcy?',
  ),
  say('worlds-confess', 'I was only conducting.', 'darcy'),
  say('worlds-who', 'Pilots, who will count for them?'),
];
const again = say('worlds-again', 'The worlds have lost the beat again. Who flies next?');

export const flyToWorlds: Record<PilotId, Line> = {
  hayes: say('worlds-hayes', 'Pilot Hayes. Count with me.'),
  grant: say('worlds-grant', 'Pilot Grant. Count with me.'),
};

const beats = say('worlds-beats', 'The number on each world is how many beats one lap takes.');
const touch = say('worlds-touch', 'Touch a world to give it a lap. Then touch the star.');

const ask = {
  hops: say(
    'worlds-hops',
    'Touch the world, and it hops. Stop on the gold number, then touch the star.',
  ),
  goal: say('worlds-goal', 'Make its last bell ring on the gold number.'),
  first: say('worlds-first', 'Find the first beat where all their last bells ring together.'),
  second: say('worlds-second', 'Their bells meet more than once. Find the second time.'),
};
const still = say('worlds-still', 'Every world needs a lap. One is standing still.');
const missed = {
  early: say('worlds-early', 'That was too soon. It needs more laps.'),
  late: say('worlds-late', 'That was too late. It needs fewer laps.'),
  apart: say('worlds-apart', 'They stopped on different beats. Look at the line.'),
  before: say('worlds-before', 'Together! But their bells met before that. Find the first time.'),
  past: say('worlds-past', 'Together! But that was not the second time.'),
};
const right = [
  say('worlds-right', 'Right on the beat. My tail agrees.'),
  say('worlds-right-again', 'Perfect timing. Cats invented it.'),
  say('worlds-song', 'I want to hear it again! That was space music!', 'sophie'),
];

/**
 * One for each flight, in turn. The sizes and laps are in worlds.ts, with their source. No
 * telescope has seen the planets as more than a dip or a glow in the light of the star:
 * https://science.nasa.gov/exoplanets/trappist1/
 */
const facts = [
  say(
    'worlds-real',
    'TRAPPIST-1 is a real star, and seven worlds go around it. All seven are roughly as big as Earth.',
    'professor',
  ),
  say(
    'worlds-notes',
    'We made each note from the real world’s lap. The shorter the lap, the higher the note.',
    'professor',
  ),
  say(
    'worlds-colors',
    'Nobody has ever seen these worlds up close. We guessed their colors, and drew them too big.',
    'professor',
  ),
  say(
    'worlds-even',
    'The real worlds are a tiny bit off the beat, and they do not all start together.',
    'professor',
  ),
];

const question = ({ beat, meeting, hops }: LapsProblem) =>
  hops ? ask.hops : beat !== undefined ? ask.goal : meeting ? ask.second : ask.first;

/** What he is told: how it works in his first puzzle, or whenever he asks to hear it again. */
export const askAbout = ({ problem }: Laps, explain: boolean): Line[] =>
  explain && !problem.hops ? [beats, question(problem), touch] : [question(problem)];

/** How these laps are doing, or what is asked. */
export function lineAboutLaps({ problem, outcome }: Laps, round: number): Line {
  const alone = problem.beat !== undefined;
  switch (outcome) {
    case 'right':
      return right[round] ?? again;
    case 'choosing':
      return question(problem);
    case 'still':
      return still;
    case 'apart':
      return missed.apart;
    case 'early':
      // Two worlds together too soon have found their first meeting, and need the second.
      return alone ? missed.early : missed.past;
    case 'late':
      return alone ? missed.late : problem.meeting ? missed.past : missed.before;
  }
}

/** What the crew has to say about this moment, in order. */
export function linesForWorlds({ stage, puzzle, round, flights }: Worlds): Line[] {
  if (stage === 'playing' && puzzle) return [lineAboutLaps(puzzle, round)];
  if (stage === 'shining') return [facts[(flights - 1) % facts.length] ?? again, again];
  return flights > 0 ? [again] : opening;
}

export const everyLapLine: Line[] = [
  ...opening,
  again,
  flyToWorlds.hayes,
  flyToWorlds.grant,
  beats,
  touch,
  ...Object.values(ask),
  still,
  ...Object.values(missed),
  ...right,
  ...facts,
];
