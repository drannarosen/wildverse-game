import type { WaveProblem } from '../game/blaster';
import type { PilotId } from '../game/mission';

/** Shots in a wave, and robot mice to send home. */
export const SHOTS = 4;

const upTo = (first: number, last: number, step = 1) =>
  Array.from({ length: Math.floor((last - first) / step) + 1 }, (_, i) => first + i * step);

type Kind = Omit<WaveProblem, 'goals'>;

/** The same gold number for a whole wave, so that he comes to know every way to make it. */
const steady = (numbers: number[], kind: Omit<Kind, 'deck'>): WaveProblem[] =>
  numbers.map((goal) => ({
    ...kind,
    goals: Array<number>(SHOTS).fill(goal),
    deck: upTo(1, goal - 1),
  }));

/** A new gold number after every shot. Each wave begins at another of them, and none comes twice running. */
const changing = (numbers: number[], kind: Kind): WaveProblem[] => {
  // A stride of about two fifths of the list jumps up and down in it.
  let stride = Math.max(Math.round(numbers.length * 0.4), 1);
  while (upTo(1, numbers.length - 1).some((i) => (i * stride) % numbers.length === 0)) stride++;
  return numbers.map((_, first) => ({
    ...kind,
    goals: upTo(0, SHOTS - 1).map((i) => numbers[(first + i * stride) % numbers.length] as number),
  }));
};

/**
 * Where any number of rocks will do, every rock is smaller than every gold number. Otherwise one
 * rock could show the gold number itself, and a boy would touch it and wonder why nothing happens.
 */
const add = { op: 'add' } as const;
const times = { op: 'times' } as const;

/**
 * The order is that of the US Common Core, read on 2026-12-25. Grade 1: to 20 (1.OA.C.6), three
 * numbers (1.OA.A.2) and tens (1.NBT.C.4). Grade 2: two-digit numbers (2.NBT.B.5). Grade 3:
 * multiplying (3.OA.C.7). Three rocks with taking away is ours. New levels come only at the end,
 * because a saved try names its level by number.
 * https://www.thecorestandards.org/Math/Content/1/OA/ and .../2/NBT/ and .../3/OA/
 */
const grant: WaveProblem[][] = [
  steady([10, 9, 8], add),
  changing(upTo(11, 17), { ...add, deck: upTo(2, 9) }),
  changing(upTo(10, 18), { ...add, deck: upTo(1, 9), slots: 3 }),
  changing(upTo(60, 100, 10), { ...add, deck: upTo(10, 50, 10) }),
  // Red rocks take away: 14 and minus 6.
  changing(upTo(3, 9), { ...add, deck: [...upTo(10, 16), ...upTo(-9, -3)], slots: 2 }),
  // The ones make ten: 26 and 14.
  changing([30, 40, 50, 60], { ...add, deck: upTo(11, 39).filter((n) => n % 10 !== 0), slots: 2 }),
  changing(upTo(7, 15), { ...add, deck: [...upTo(3, 9), ...upTo(-6, -2)], slots: 3 }),
  changing([8, 10, 12, 15, 16, 18, 20], { ...times, deck: upTo(2, 6) }),
  changing([21, 24, 28, 30, 32, 35, 36, 40, 42, 45, 48, 54, 56, 63, 72], {
    ...times,
    deck: upTo(2, 9),
  }),
];

/** Hayes counts dots first, and comes to what Grant starts with. */
export const blasterLevels: Record<PilotId, WaveProblem[][]> = {
  hayes: [
    steady([3, 4], { ...add, dots: true }),
    steady([5, 6], { ...add, dots: true }),
    steady([5, 6, 7], add),
    ...grant,
  ],
  grant,
};
