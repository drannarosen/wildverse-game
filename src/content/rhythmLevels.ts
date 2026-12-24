import type { PilotId } from '../game/mission';
import { BEATS, hasOneWay, type LapsProblem, type RingProblem } from '../game/rhythm';

/** The bells of each unit, written with letters: every way to choose them from so many bells. */
function units(shape: string, bells: number): number[][] {
  const letters = [...new Set(shape)];
  const ways = letters.reduce<number[][]>(
    (chosen) =>
      chosen.flatMap((way) =>
        Array.from({ length: bells }, (_, bell) => bell)
          .filter((bell) => !way.includes(bell))
          .map((bell) => [...way, bell]),
      ),
    [[]],
  );
  return ways.map((way) => [...shape].map((letter) => way[letters.indexOf(letter)] ?? 0));
}

/** Every ring of these units with places missing, as long as one way alone to fill them repeats. */
const rings = (shapes: string[], bells: number, places: number, empties: number[][]) =>
  shapes
    .flatMap((shape) => units(shape, bells))
    .flatMap((unit) =>
      empties.map((empty): RingProblem => {
        const choice = Array.from({ length: bells }, (_, bell) => bell);
        return { unit, places, empty, bells: choice };
      }),
    )
    .filter(hasOneWay);

/**
 * Bells round Io's orbit, easiest first. Two bells in turn come before units of three and four:
 * https://cdn.vanderbilt.edu/vu-sub/wp-content/uploads/sites/280/2023/07/19192122/KFollowup_SRCD2019_Final-1.pdf
 */
export const ringLevels: RingProblem[][] = [
  // Ding, dong, with one bell missing.
  rings(['AB'], 2, 6, [[5], [4], [3]]),
  rings(['AB'], 2, 6, [
    [4, 5],
    [3, 4],
    [2, 5],
  ]),
  // Ding, dong, dong.
  rings(['ABB', 'AAB'], 2, 6, [[5], [4], [3]]),
  rings(['ABB', 'AAB'], 2, 6, [
    [4, 5],
    [3, 5],
    [3, 4],
  ]),
  // Three different bells.
  rings(['ABC'], 3, 6, [
    [4, 5],
    [2, 4],
    [3, 5],
  ]),
  // Units of four, and a whole unit to finish.
  [
    ...rings(['AABB', 'ABBB', 'AAAB'], 2, 8, [[5, 6, 7]]),
    ...rings(['ABCB'], 3, 8, [[5, 6, 7]]),
    ...rings(['ABC'], 3, 6, [[3, 4, 5]]),
  ],
  // Half of the bells are gone, from here and there, so no whole unit is left to copy.
  rings(['AABC', 'ABBC', 'ABCC', 'ABCB'], 3, 8, [
    [1, 3, 4, 6],
    [0, 2, 5, 7],
    [2, 3, 4, 5],
  ]),
];

/** One world, for so many laps: how many until this beat? */
const reach = (every: number, least: number, most: number) =>
  Array.from({ length: most - least + 1 }, (_, i) => every * (least + i))
    .filter((beat) => beat <= BEATS)
    .map((beat) => ({ every: [every], beat }));
const meet = (...every: number[]) => ({ every });

const level = (shown: boolean, problems: Omit<LapsProblem, 'shown'>[]): LapsProblem[] =>
  problems.map((problem) => ({ ...problem, shown }));

/** Laps of TRAPPIST-1's planets e, f, g and h, which take 2, 3, 4 and 6 beats. */
const laps: LapsProblem[][] = [
  // Skip counting along the line: 2, 4, 6.
  level(true, [...reach(2, 3, 7), ...reach(3, 3, 6), ...reach(4, 3, 4)]),
  // The same without the line: 3 × ? = 15.
  level(false, [...reach(2, 6, 12), ...reach(3, 4, 8), ...reach(4, 3, 6), ...reach(6, 2, 4)]),
  // Where do two first meet?
  level(true, [meet(2, 3), meet(2, 4), meet(2, 6), meet(3, 6)]),
  level(true, [meet(3, 4), meet(4, 6), meet(2, 3)]),
  level(false, [meet(3, 4), meet(4, 6), meet(2, 3), meet(2, 4), meet(3, 6)]),
  // Three at once.
  level(false, [meet(2, 3, 4), meet(3, 4, 6), meet(2, 3, 6), meet(2, 4, 6)]),
  // Not the first time they meet, but the second.
  level(false, [
    { ...meet(2, 3), meeting: 2 },
    { ...meet(3, 4), meeting: 2 },
    { ...meet(4, 6), meeting: 2 },
    { ...meet(2, 4), meeting: 2 },
    { ...meet(2, 6), meeting: 2 },
    { ...meet(3, 6), meeting: 2 },
  ]),
  // The second time for three.
  level(false, [
    { ...meet(2, 3, 4), meeting: 2 },
    { ...meet(2, 3, 6), meeting: 2 },
    { ...meet(2, 4, 6), meeting: 2 },
    { ...meet(3, 4, 6), meeting: 2 },
  ]),
];

/** Hop along the line to the gold number: two or three hops, and then a few more. */
const hops = [
  [...reach(2, 2, 3), ...reach(3, 2, 3), ...reach(4, 2, 2)],
  [...reach(2, 4, 6), ...reach(3, 3, 5), ...reach(4, 2, 4)],
].map((problems) => level(true, problems).map((problem) => ({ ...problem, hops: true as const })));

/** Hayes starts with hops, and goes on to what Grant starts with. */
export const lapsLevels: Record<PilotId, LapsProblem[][]> = {
  hayes: [...hops, ...laps],
  grant: laps,
};
