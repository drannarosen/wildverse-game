import { heightLevels } from '../content/marsLevels';
import type { MarsPlaceName } from '../content/marsPlaces';
import type { Attempt, HeightTry } from '../learning/attempt';
import { ROUNDS } from './mission';
import type { Seen } from './progress';
import { type Rules, type Visit, type VisitEvent, visitProgress, visitStep } from './visit';

/**
 * The rules at Mars. The ship stands at one height and must land by a flag at another. He sets how
 * far up or down it goes, in whole kilometres, and it flies exactly that.
 */
export type HeightProblem = {
  place: MarsPlaceName;
  from: number;
  to: number;
  /** Is the ruler shown while he chooses, with his hops on it, or only as the ship flies? */
  shown: boolean;
};

export type Climb = {
  problem: HeightProblem;
  /** What he has set: hops of ten and hops of one. Either is below zero when it goes down. */
  tens: number;
  ones: number;
  /** `still` is with nothing set. `low` and `high` are where the ship came out beside the flag. */
  outcome: 'choosing' | 'still' | 'low' | 'high' | 'right';
  misses: number;
};

export type ClimbEvent = { type: 'climb'; by: 1 | -1 | 10 | -10 } | { type: 'send' };

/** How far each ruler reaches. There is always room above the highest flag, to go too far. */
export const RULERS: Record<MarsPlaceName, { low: number; high: number }> = {
  elysium: { low: 0, high: 12 },
  olympus: { low: 0, high: 23 },
  hellas: { low: -9, high: 3 },
};

/** Ten at a time only where there is room for it. */
export const hasTens = ({ place }: HeightProblem) => place === 'olympus';

export const newClimb = (problem: HeightProblem): Climb => ({
  problem,
  ...{ tens: 0, ones: 0, outcome: 'choosing', misses: 0 },
});

export const climbOf = ({ tens, ones }: Pick<Climb, 'tens' | 'ones'>) => 10 * tens + ones;

/** After a flight, or two misses, the ruler comes out whatever the level. */
export const showsRuler = ({ problem, misses, outcome }: Climb) =>
  problem.shown || misses >= 2 || ['low', 'high', 'right'].includes(outcome);

export function heightsStep(state: Climb, event: ClimbEvent): Climb {
  if (state.outcome === 'right') return state;
  const { problem, tens, ones, misses } = state;
  if (event.type === 'send') {
    const off = problem.from + climbOf(state) - problem.to;
    // With nothing set he is only trying it out, which is never a miss.
    if (climbOf(state) === 0) return { ...state, outcome: 'still' };
    if (off === 0) return { ...state, outcome: 'right' };
    return { ...state, outcome: off < 0 ? 'low' : 'high', misses: misses + 1 };
  }
  const ten = Math.abs(event.by) === 10;
  const after = ten ? { tens: tens + Math.sign(event.by), ones } : { tens, ones: ones + event.by };
  const height = problem.from + climbOf(after);
  const { low, high } = RULERS[problem.place];
  const fits = height >= low && height <= high && (!ten || hasTens(problem));
  return { ...state, ...(fits && after), outcome: 'choosing' };
}

/** The hops he set, upward ones first, so that the ship never dips into the ground on its way. */
export function hopsOf({ tens, ones }: Pick<Climb, 'tens' | 'ones'>): number[] {
  const all = [
    ...Array<number>(Math.abs(tens)).fill(10 * Math.sign(tens)),
    ...Array<number>(Math.abs(ones)).fill(Math.sign(ones)),
  ];
  return [...all.filter((hop) => hop > 0), ...all.filter((hop) => hop < 0)];
}

/** The flight, in seconds: a breath, the hops, the way across, and time to see how it ended. */
export const FLIGHT = { lead: 0.4, hop: 0.34, across: 1.3, tail: 0.7 };

/**
 * The plan of a flight. Going up, the ship climbs where it stands and then crosses to the flag, but
 * if it is too low the mountain stops it on the way, at the first ground as high as it is. Going
 * down it crosses first, and comes down over the flag as far as he said, or until it meets the ground.
 */
function planOf(climb: Climb) {
  const { from, to } = climb.problem;
  const net = climbOf(climb);
  const uphill = to > from;
  /** The height of the ground where it ends. There is a flag's place for each height. */
  const near = net > 0 ? (uphill ? Math.min(from + net, to) : to) : uphill ? from : to;
  const across = near === from ? 0 : FLIGHT.across;
  const heights = [from];
  for (const hop of hopsOf(climb)) heights.push((heights.at(-1) ?? from) + hop);
  /** How many hops it makes before it meets the ground, the last perhaps in part. */
  let hops = heights.length - 1;
  if (net < 0) {
    const under = heights.findIndex((height) => height < near);
    if (under > 0) {
      const [before = 0, after = 0] = [heights[under - 1], heights[under]];
      hops = under - 1 + (before - near) / (before - after);
    }
  }
  const climbs = hops * FLIGHT.hop;
  const starts = net > 0 ? { hop: FLIGHT.lead, cross: FLIGHT.lead + climbs } : undefined;
  return {
    near,
    heights,
    hops,
    across,
    hopFrom: starts?.hop ?? FLIGHT.lead + across,
    crossFrom: starts?.cross ?? FLIGHT.lead,
    seconds: FLIGHT.lead + climbs + across + FLIGHT.tail,
  };
}

export const flightSeconds = (climb: Climb) => planOf(climb).seconds;

const part = (p: number) => Math.min(Math.max(p, 0), 1);
const eased = (p: number) => p * p * (3 - 2 * p);

/**
 * Where the ship is: how high, and how far it is on its way, from 0 to 1, to the place where the
 * ground is `near` high. `hopped` is how many hops it has made.
 */
export function shipAt(climb: Climb, seconds: number) {
  const { near, heights, hops, across, hopFrom, crossFrom } = planOf(climb);
  const hopped = Math.min(Math.max((seconds - hopFrom) / FLIGHT.hop, 0), hops);
  const last = Math.min(Math.floor(hopped), heights.length - 1);
  const [a = 0, b = a] = [heights[last], heights[last + 1]];
  const height = a + (b - a) * (hopped - last);
  const over = across === 0 ? 0 : eased(part((seconds - crossFrom) / across));
  return { near, over, height, hopped };
}

/** Each hop's note, and the height the ship has come to with it. */
export function ringing(climb: Climb): { at: number; height: number }[] {
  const { heights, hops, hopFrom } = planOf(climb);
  return heights
    .slice(1, Math.floor(hops + 1e-9) + 1)
    .map((height, i) => ({ at: hopFrom + (i + 1) * FLIGHT.hop, height }));
}

/** Mars, where each puzzle is one landing. */
export type Mars = Visit<Climb>;
export type MarsEvent = ClimbEvent | VisitEvent;

const rules: Rules<HeightProblem, Climb, ClimbEvent> = {
  levels: heightLevels,
  begin: newClimb,
  step: heightsStep,
};
export const marsStep = (mars: Mars, event: MarsEvent): Mars => visitStep(rules, mars, event);

/** What to save when the ship is sent. Nothing, while nothing is set. */
export function heightTryAt(mars: Mars, seen: Seen): HeightTry | undefined {
  const { pilot, round, level, puzzle: before } = mars;
  if (!pilot || !before || before.outcome === 'right') return undefined;
  const { outcome } = heightsStep(before, { type: 'send' });
  if (outcome === 'still') return undefined;
  return {
    ...seen,
    pilot,
    skill: 'heights',
    level,
    ...before.problem,
    answer: { tens: before.tens, ones: before.ones },
    misses: before.misses,
    finished: outcome === 'right' && round === ROUNDS - 1 ? 'flight' : null,
  };
}

export const heightTryRight = ({ from, to, answer }: HeightTry) => from + climbOf(answer) === to;

export const heightProgressFrom = (attempts: Attempt[]) =>
  visitProgress(
    heightLevels,
    attempts.filter((attempt) => attempt.skill === 'heights').filter(heightTryRight),
  );
