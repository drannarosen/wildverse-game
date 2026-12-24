import type { Bells } from '../game/bells';
import type { PilotId } from '../game/mission';
import type { Ring } from '../game/rhythm';
import { type Line, say } from './line';

/** What the crew says at Jupiter. */
const opening = [
  say('io-call', 'This is Jupiter. Its moon Io has lost some of its bells. Darcy?'),
  say('io-confess', 'I was only borrowing them.', 'darcy'),
  say('io-who', 'Pilots, who will put them back?'),
];
const again = say('io-again', 'More bells have gone missing. Who flies next?');

export const flyToBells: Record<PilotId, Line> = {
  hayes: say('bells-hayes', 'Pilot Hayes. Your ears, please.'),
  grant: say('bells-grant', 'Pilot Grant. Your ears, please.'),
};

/** Before Io plays what is there. */
export const listen = say('bells-listen', 'Listen to the bells.');

const which = {
  one: say('bells-which-one', 'Which bell is missing? Hang it up, then touch Io.'),
  many: say('bells-which-many', 'Which bells are missing? Hang them up, then touch Io.'),
};
const gaps = {
  one: say('bells-gap', 'One place is still empty.'),
  many: say('bells-gaps', 'Some places are still empty.'),
};
const wrong = {
  one: say('bells-wrong', 'One bell broke the pattern. Look, it fell!'),
  many: say('bells-wrongs', 'Those bells broke the pattern. Look, they fell!'),
};
const right = [
  say('bells-right', 'The pattern goes round and round. My ears approve.'),
  say('bells-right-again', 'Every bell is in its place. Jupiter is waking up.'),
  say('bells-lights', 'Look! Jupiter is glowing!', 'sophie'),
];

/**
 * One for each flight, in turn.
 * Northern lights, volcanoes: https://science.nasa.gov/jupiter/jupiter-moons/io/facts/
 * A lap of 1.769 days: https://en.wikipedia.org/wiki/Io_(moon)
 * How far away it really is: 422,000 km, or six times Jupiter's radius, from NASA's Horizons.
 */
const facts = [
  say(
    'io-lights',
    'Those are northern lights. The real Jupiter has them too, and Io helps to make them.',
    'professor',
  ),
  say(
    'io-bells',
    'There are no real bells out there, and the real Io is much farther from Jupiter.',
    'professor',
  ),
  say(
    'io-volcanoes',
    'Io has hundreds of volcanoes. No other world around our Sun is so fiery.',
    'professor',
  ),
  say('io-lap', 'The real Io goes all the way around in less than two days.', 'professor'),
];

const byCount = (count: number, { one, many }: { one: Line; many: Line }) =>
  count === 1 ? one : many;
const emptyIn = ({ hung }: Ring) => hung.filter((bell) => bell === null).length;

/** How this ring is doing, or what it asks. */
export function lineAboutRing(ring: Ring, round: number): Line {
  switch (ring.outcome) {
    case 'right':
      return right[round] ?? which.one;
    case 'wrong':
      return byCount(ring.wrong.length, wrong);
    case 'gaps':
      return byCount(emptyIn(ring), gaps);
    case 'choosing':
      return byCount(ring.problem.empty.length, which);
  }
}

/** What the crew has to say about this moment, in order. */
export function linesForBells({ stage, puzzle: ring, round, flights }: Bells): Line[] {
  if (stage === 'playing' && ring) return [lineAboutRing(ring, round)];
  if (stage === 'shining') return [facts[(flights - 1) % facts.length] ?? again, again];
  return flights > 0 ? [again] : opening;
}

export const everyBellLine: Line[] = [
  ...opening,
  again,
  flyToBells.hayes,
  flyToBells.grant,
  listen,
  ...[which, gaps, wrong].flatMap(({ one, many }) => [one, many]),
  ...right,
  ...facts,
];
