import { type Climb, climbOf, type Mars } from '../game/heights';
import type { PilotId } from '../game/mission';
import { type Line, say } from './line';

/** What the crew says at Mars. */
const opening = [
  say('mars-call', 'This is Mars. Somebody has stuck gold flags all over it. Sophie?'),
  say('mars-confess', 'I was marking the best places to dig!', 'sophie'),
  say('mars-who', 'Pilots, who will land beside them?'),
];
const again = say('mars-again', 'Sophie has found another good place to dig. Who flies next?');

export const flyToMars: Record<PilotId, Line> = {
  hayes: say('mars-hayes', 'Pilot Hayes. Mind the mountain.'),
  grant: say('mars-grant', 'Pilot Grant. Mind the mountain.'),
};

const ask = {
  hops: say(
    'mars-hops',
    'Go up or down with the arrows. Stop at the gold number, then touch the ship.',
  ),
  heights: say('mars-heights', 'The numbers say how high the ground is, in kilometers.'),
  below: say('mars-below', 'Below zero we count down: minus 1, minus 2, minus 3.'),
  far: say('mars-far', 'How far up or down is the flag? Set it, then touch the ship.'),
};
const still = say('mars-still', 'The ship is still on the ground. Touch an arrow first.');
const missed = {
  mountain: say('mars-mountain', 'The mountain is in the way. The flag is higher up.'),
  over: say('mars-over', 'That was too high. The flag is below us.'),
  hanging: say('mars-hanging', 'We are still in the air. The flag is farther down.'),
  ground: say('mars-ground', 'Bump. That was too far down. We met the ground first.'),
};
const right = [
  say('mars-right', 'A perfect landing. Not one whisker moved.'),
  say('mars-right-again', 'Exactly the right height. You may land my ship any day.'),
  say('mars-dig', 'You found my flag! Can I dig now? Can I?', 'sophie'),
];

/**
 * One for each flight, in turn. The laser is MOLA, and how zero is chosen is in its description:
 * https://pds-geosciences.wustl.edu/missions/mgs/megdr.html . The heights are checked in
 * marsPlaces.test.ts, and the colours come from art/mars/mars.py.
 */
const facts = [
  say(
    'mars-laser',
    'This is the real ground of Mars. A spacecraft measured it with a laser. We drew it much too tall.',
    'professor',
  ),
  say(
    'mars-olympus',
    'The top of Olympus Mons is more than twice as high as the top of Mount Everest.',
    'professor',
  ),
  say(
    'mars-zero',
    'On Earth we count heights from the sea. Mars has no sea, so scientists chose a zero for it.',
    'professor',
  ),
  say(
    'mars-hellas',
    'The lowest place on Mars is 8 kilometers below zero. It is in a giant hollow called Hellas.',
    'professor',
  ),
  say(
    'mars-color',
    'Mars has the color of rust and dust. The low Sun here is our own idea, to show the hills.',
    'professor',
  ),
];

/** What he is told: how it works in his first puzzle, or whenever he asks to hear it again. */
export function askAboutClimb({ problem }: Climb, explain: boolean): Line[] {
  const { hops, heights, below, far } = ask;
  if (problem.place === 'elysium') return [problem.shown ? hops : far];
  return explain ? [problem.place === 'hellas' ? below : heights, far] : [far];
}

/** How this flight went, or what is asked. */
export function lineAboutClimb(climb: Climb, round: number): Line {
  const { from, to } = climb.problem;
  switch (climb.outcome) {
    case 'right':
      return right[round] ?? again;
    case 'choosing':
      return askAboutClimb(climb, false)[0] ?? ask.far;
    case 'still':
      return still;
    case 'low':
      return to > from ? missed.mountain : missed.ground;
    case 'high':
      return to > from || climbOf(climb) > 0 ? missed.over : missed.hanging;
  }
}

/** What the crew has to say about this moment, in order. */
export function linesForMars({ stage, puzzle, round, flights }: Mars): Line[] {
  if (stage === 'playing' && puzzle) return [lineAboutClimb(puzzle, round)];
  if (stage === 'shining') return [facts[(flights - 1) % facts.length] ?? again, again];
  return flights > 0 ? [again] : opening;
}

export const everyMarsLine: Line[] = [
  ...opening,
  again,
  flyToMars.hayes,
  flyToMars.grant,
  ...Object.values(ask),
  still,
  ...Object.values(missed),
  ...right,
  ...facts,
];
