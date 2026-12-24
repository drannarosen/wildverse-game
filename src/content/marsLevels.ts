import type { HeightProblem } from '../game/heights';
import type { PilotId } from '../game/mission';
import { type MarsPlaceName, marsPlaces } from './marsPlaces';

type Climb = { from: number; to: number; by: number; low: number; high: number };

/** Every climb between two flags of this place that keeps to the rule of the level. */
function level(place: MarsPlaceName, shown: boolean, rule: (climb: Climb) => boolean) {
  const { low, high } = marsPlaces[place];
  const heights = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  return heights.flatMap((from) =>
    heights
      .filter((to) => {
        const ends = { low: Math.min(from, to), high: Math.max(from, to) };
        return to !== from && rule({ from, to, by: Math.abs(to - from), ...ends });
      })
      .map((to): HeightProblem => ({ place, from, to, shown })),
  );
}
const between = (n: number, least: number, most: number) => n >= least && n <= most;

/** Grant's levels: within 20, then without the ruler, then below zero. */
const grant = [
  level('olympus', true, ({ by, low, high }) => between(by, 4, 8) && low >= 2 && high <= 14),
  // Over the ten: 8 to 15 is 2 and 5 more, or ten and 3 back.
  level('olympus', false, ({ by, low, high }) => between(by, 4, 9) && low < 10 && high > 10),
  level('olympus', false, ({ by }) => by >= 11),
  // His first numbers below zero, on a ruler that he can see.
  level('hellas', true, ({ by, low }) => between(by, 3, 8) && low < 0),
  level('hellas', false, ({ by, low, high }) => between(by, 3, 7) && low < 0 && high >= 0),
  // Across zero, with some way to go on both sides of it.
  level('hellas', false, ({ by, low, high }) => by >= 5 && low < 0 && high > 0),
  // Both below: minus 2 is higher than minus 7.
  level('hellas', false, ({ by, high }) => by >= 4 && high < 0),
];

/** Hayes counts up, then down, and comes to what Grant starts with. */
export const heightLevels: Record<PilotId, HeightProblem[][]> = {
  hayes: [
    level('elysium', true, ({ from, to, by }) => to > from && by >= 2 && to <= 4),
    level('elysium', true, ({ from, to, by }) => to > from && from > 0 && between(by, 3, 5)),
    level('elysium', true, ({ from, to, by }) => to < from && between(by, 3, 4)),
    level('elysium', true, ({ by }) => between(by, 6, 8)),
    // Without the ruler he counts on in his head.
    level('elysium', false, ({ by, low }) => between(by, 2, 3) && low > 0),
    ...grant,
  ],
  grant,
};
