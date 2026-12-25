import type { Blaster, Wave, WaveProblem } from '../game/blaster';
import { type PilotId, ROUNDS } from '../game/mission';
import { type Line, say } from './line';

/** What the crew says at Nova Blaster, the arcade machine that Nova made about Nova. */
const opening = [
  say('blaster-call', 'This is Nova Blaster. I made this game myself. It is about me.'),
  say('blaster-mice', 'Robot mice have stolen all the cheese!', 'darcy'),
  say('blaster-who', 'Pilots, who will get it back?'),
];
const again = say('blaster-again', 'The mice are back for more. Who plays next?');

export const startBlaster: Record<PilotId, Line> = {
  hayes: say('blaster-hayes', 'Pilot Hayes, take the blaster. Think of the cheese.'),
  grant: say('blaster-grant', 'Pilot Grant, take the blaster. Think of the cheese.'),
};

const ask = {
  dots: say('blaster-dots', 'Count the dots. Touch rocks that make the gold number together.'),
  add: say(
    'blaster-add',
    'Touch rocks that add up to the gold number, and the blaster fires by itself.',
  ),
  three: say('blaster-three', 'Now use exactly three rocks to make the gold number.'),
  two: say('blaster-two', 'Use exactly two rocks to make the gold number.'),
  minus: say('blaster-minus', 'Red rocks take away. Touch one white rock and one red rock.'),
  mixed: say(
    'blaster-mixed',
    'Red rocks take away. Make the gold number with exactly three rocks.',
  ),
  times: say('blaster-times', 'Now the rocks multiply. 3 times 4 makes 12.'),
};
const missed = {
  over: say('blaster-over', 'Too much! The blaster got hot. Try other rocks.'),
  under: say('blaster-under', 'That is not enough yet. Try other rocks.'),
};
/** After the first two waves, and as the last one begins. */
const between = [
  say('blaster-squeak', 'Squeak, squeak, gone. Here come more of them.'),
  say('blaster-big', 'Uh oh. That is a very big mouse.', 'darcy'),
];
const won = say('blaster-won', 'We got all the cheese back! Cheese for everyone!', 'sophie');

/** One for each game, in turn. */
const facts = [
  say(
    'blaster-pairs',
    'Two numbers make 10 in only five ways: 1 and 9, 2 and 8, 3 and 7, 4 and 6, 5 and 5.',
    'professor',
  ),
  say(
    'blaster-order',
    'You can add numbers in any order you like. The answer is always the same.',
    'professor',
  ),
  say(
    'blaster-pitch',
    'Listen to the blaster. At the gold number its note is one whole octave above where it began.',
    'professor',
  ),
];

/** What kind of sum it is, so that it is explained when it is new. */
export function kindOf({ op, slots, dots, deck }: WaveProblem): keyof typeof ask {
  if (dots) return 'dots';
  if (op === 'times') return 'times';
  const minus = deck.some((n) => n < 0);
  if (slots === 3) return minus ? 'mixed' : 'three';
  if (slots) return minus ? 'minus' : 'two';
  return 'add';
}
export const askAboutWave = ({ problem }: Wave): Line => ask[kindOf(problem)];

/** After a slip. */
export const lineAboutSlip = ({ outcome }: Wave): Line | undefined =>
  outcome === 'over' || outcome === 'under' ? missed[outcome] : undefined;

/** As a wave begins, after the first. */
export const lineBetween = (round: number): Line | undefined => between[round - 1];

/** What the crew has to say about this moment, in order. */
export function linesForBlaster({ stage, puzzle, round, flights }: Blaster): Line[] {
  if (stage === 'playing' && puzzle) {
    if (puzzle.outcome === 'right' && round === ROUNDS - 1) return [won];
    return [askAboutWave(puzzle)];
  }
  if (stage === 'shining') return [facts[(flights - 1) % facts.length] ?? again, again];
  return flights > 0 ? [again] : opening;
}

export const everyBlasterLine: Line[] = [
  ...opening,
  again,
  startBlaster.hayes,
  startBlaster.grant,
  ...Object.values(ask),
  ...Object.values(missed),
  ...between,
  won,
  ...facts,
];
