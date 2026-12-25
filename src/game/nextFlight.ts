import { type Destination, placeOf } from '../content/destinations';
import type { Attempt } from '../learning/attempt';
import { type PilotId, pilots } from './mission';

/** The last try of each pilot in each place, by its id. Ids are in the order of the tries. */
export type LastTries = Record<PilotId, Partial<Record<Destination, string>>>;
export const newcomer: LastTries = { hayes: {}, grant: {} };

export function lastTries(tries: Attempt[]): LastTries {
  const last: LastTries = { hayes: {}, grant: {} };
  for (const { id, pilot, skill } of tries) {
    const place = placeOf[skill];
    if (place) last[pilot][place] = id;
  }
  return last;
}

/** A place he has not seen is picked in this order: what a story needs first, and hard sums late. */
const FIRST: Destination[] = ['star', 'jupiter', 'mars', 'signal', 'trappist', 'sun'];

type Known = {
  last: LastTries;
  /** Who has done his half for the star outside. */
  flown: readonly PilotId[];
  /** Who has said that he is flying. */
  pilot: PilotId | null;
  /** Has a throw at our Sun been seen to its end? No try is kept there, so there is no telling when. */
  sunSeen: boolean;
};

/**
 * Where Nova says to fly next. First the star, if one brother has done his half and it waits for
 * the other; then a place that is new; then the one left longest ago. It only invites.
 */
export function nextFlight({ last, flown, pilot, sunSeen }: Known): Destination {
  const both = flown.length === pilots.length;
  if (both || (flown.length > 0 && !(pilot && flown.includes(pilot)))) return 'star';
  // If he has done his half, the star is his brother's.
  const open = FIRST.filter((place) => place !== 'star' || flown.length === 0);
  /** The latest try there, of him alone or of either. */
  const when = (place: Destination) =>
    (pilot ? [pilot] : pilots)
      .map((one) => last[one][place] ?? '')
      .sort()
      .at(-1) as string;
  const fresh = open.find((place) => (place === 'sun' ? !sunSeen : when(place) === ''));
  if (fresh) return fresh;
  const [longest] = open
    .filter((place) => place !== 'sun')
    .sort((a, b) => (when(a) < when(b) ? -1 : 1));
  return longest ?? 'star';
}

/** A piece of cheese comes home with every finished game of Nova Blaster. */
export const cheeseOf = (tries: Attempt[]): Record<PilotId, number> => {
  const won = (pilot: PilotId) =>
    tries.filter((one) => one.pilot === pilot && one.skill === 'totals' && one.finished).length;
  return { hayes: won('hayes'), grant: won('grant') };
};
