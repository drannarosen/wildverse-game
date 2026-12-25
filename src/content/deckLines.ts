import type { PilotId } from '../game/mission';
import type { Destination } from './destinations';
import { type Line, say } from './line';

/**
 * What they hear on the deck of Nova Station, once in each visit to the game. Sun and Moon are where
 * JPL has them: src/physics/realSky.ts.
 */
const welcome = [
  say('station-earth', 'This is Nova Station. That is our Earth, turning below us.'),
  say('station-moon', 'And the Moon is lit just as the real one is today.', 'professor'),
];
const who = say('station-who', 'Who is flying today? Touch your badge.');

/** Said as a boy touches his badge. Both get the same words. */
export const aboard: Record<PilotId, Line> = {
  hayes: say('aboard-hayes', 'Pilot Hayes. The deck is yours.'),
  grant: say('aboard-grant', 'Pilot Grant. The deck is yours.'),
};

/** Nova's pick, the globe that is lit. */
const picks: Record<Destination, Line> = {
  star: say('pick-star', 'I pick the sleeping star. Touch it, and we fly there.'),
  jupiter: say('pick-jupiter', 'I pick Jupiter. Touch it, and listen to its bells.'),
  mars: say('pick-mars', 'I pick Mars. Touch it, and we go for a landing.'),
  signal: say('pick-signal', 'Somebody is calling us. I pick the lost pod. Touch it.'),
  trappist: say('pick-trappist', 'I pick a red star with many worlds. Touch it.'),
  sun: say('pick-sun', 'I pick our Sun. Touch it, and we throw some planets.'),
};
/** One brother has done his half. */
const pickHalf = say('pick-half', 'The star is half awake. Touch it, and we finish it.');

export const pickLine = (pick: Destination, half: boolean): Line =>
  pick === 'star' && half ? pickHalf : picks[pick];

export const linesForDeck = (pick: Destination, half: boolean, pilot: PilotId | null): Line[] => [
  ...welcome,
  ...(pilot ? [] : [who]),
  pickLine(pick, half),
];

export const everyDeckLine: Line[] = [
  ...welcome,
  who,
  ...Object.values(aboard),
  ...Object.values(picks),
  pickHalf,
];
