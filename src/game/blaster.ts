import { blasterLevels } from '../content/blasterLevels';
import type { Attempt, BlasterTry } from '../learning/attempt';
import { type PilotId, ROUNDS } from './mission';
import type { Seen } from './progress';
import { seededRandom } from './random';
import { type Rules, type Visit, type VisitEvent, visitProgress, visitStep } from './visit';

/**
 * The rules of Nova Blaster, the arcade machine. Rocks with numbers fall and bounce. He touches
 * rocks, the blaster joins them with lightning, and as soon as they make the gold number it fires.
 * So the sum is the shot: there is no question to answer first, and nothing to shoot afterwards.
 */
export type WaveProblem = {
  op: 'add' | 'times';
  /** The gold number of each shot. A wave is over after the last. */
  goals: number[];
  /** The numbers a rock may have. Those below zero take away. */
  deck: number[];
  /** Exactly so many rocks. If left out, any number of them will do. */
  slots?: number;
  /** The rocks show dots to count, and not a digit. */
  dots?: boolean;
};

/** Each lane holds one rock, so that no two are ever in front of each other. */
export type Rock = { id: number; n: number; lane: number };
export const LANES = 7;

/** How the last shot or slip went, to be drawn and heard. `total` is what the rocks made. */
export type Shot = { rocks: Rock[]; total: number; goal: number };

export type Wave = {
  problem: WaveProblem;
  rocks: Rock[];
  /** The rocks he has joined, by id, in his order. */
  chain: number[];
  /** Shots that hit, so far. */
  done: number;
  /** Slips in this wave, and at this gold number. */
  slips: number;
  here: number;
  /** What counts for his level. One slip in a wave is forgiven, since a finger can miss a rock. */
  misses: number;
  outcome: 'aiming' | 'hit' | 'over' | 'under' | 'right';
  last: Shot | null;
  nextId: number;
  seed: number;
};

export type WaveEvent = { type: 'touch'; id: number };

/** How many slips are a finger's, and not a mistake. A design guess. */
const FORGIVEN = 1;
/** No level needs more rocks than this for its gold number. */
const REACH = 3;

export const totalOf = (op: WaveProblem['op'], numbers: number[]) =>
  op === 'add' ? numbers.reduce((a, b) => a + b, 0) : numbers.reduce((a, b) => a * b, 1);

export const goalOf = ({ problem, done }: Wave) =>
  problem.goals[Math.min(done, problem.goals.length - 1)] ?? 0;

export const chained = ({ rocks, chain }: Wave): Rock[] =>
  chain.flatMap((id) => rocks.find((rock) => rock.id === id) ?? []);

/** Every way to take `size` of these, in their order. */
function some<T>(from: T[], size: number): T[][] {
  if (size === 0) return [[]];
  return from.flatMap((one, i) => some(from.slice(i + 1), size - 1).map((rest) => [one, ...rest]));
}

/** Rocks that make the gold number, the fewest first, or none. */
export function answerIn<R extends { n: number }>(
  rocks: R[],
  { op, slots }: Pick<WaveProblem, 'op' | 'slots'>,
  goal: number,
): R[] | undefined {
  const sizes = slots ? [slots] : [2, 3];
  for (const size of sizes) {
    const found = some(rocks, size).find(
      (few) =>
        totalOf(
          op,
          few.map(({ n }) => n),
        ) === goal,
    );
    if (found) return found;
  }
  return undefined;
}

/**
 * The rock to touch next, whatever he holds already. If what he holds can still make the gold
 * number, it is one that goes with it, on the shortest way. If not, it is one to let go.
 */
export function hintFor(wave: Wave): number | null {
  if (wave.outcome === 'right') return null;
  const { rocks, chain, problem } = wave;
  const goal = goalOf(wave);
  /** So many more of the free rocks, from this place in the list on, that bring it to the goal. */
  const more = (free: Rock[], count: number, total: number, from = 0): Rock[] | undefined => {
    if (count === 0) return total === goal ? [] : undefined;
    for (let i = from; i <= free.length - count; i++) {
      const rock = free[i] as Rock;
      const rest = more(free, count - 1, totalOf(problem.op, [total, rock.n]), i + 1);
      if (rest) return [rock, ...rest];
    }
    return undefined;
  };
  /** The fewest rocks that finish what these have begun. */
  const finish = (held: Rock[]): Rock[] | undefined => {
    const free = rocks.filter((rock) => !held.includes(rock));
    const total = totalOf(
      problem.op,
      held.map(({ n }) => n),
    );
    const [least, most] = problem.slots ? [problem.slots, problem.slots] : [2, rocks.length];
    for (let size = Math.max(least, held.length + 1); size <= most; size++) {
      const found = more(free, size - held.length, total);
      if (found) return found;
    }
    return undefined;
  };
  const held = chained(wave);
  const next = finish(held)?.[0];
  if (next) return next.id;
  // Letting go of one may be enough. If not, the last one goes, and then he sees again.
  const wrong = chain.find((id) => finish(held.filter((rock) => rock.id !== id)));
  return wrong ?? chain.at(-1) ?? null;
}

/** Rocks for the empty lanes, so that the gold number can always be made. */
function refill(problem: WaveProblem, rocks: Rock[], goal: number, nextId: number, seed: number) {
  const random = seededRandom(seed);
  const { deck } = problem;
  const take = <T>(from: T[]) => from[Math.floor(random() * from.length)] as T;
  const taken = new Set(rocks.map(({ lane }) => lane));
  const lanes = Array.from({ length: LANES }, (_, i) => i).filter((lane) => !taken.has(lane));
  // In no order, or the answer would always be in the lanes on the right.
  for (let i = lanes.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [lanes[i], lanes[j]] = [lanes[j] as number, lanes[i] as number];
  }
  const reach = Math.min(lanes.length, problem.slots ?? REACH);
  const free = Array.from({ length: lanes.length - reach }, () => take(deck));
  const there = [...rocks.map(({ n }) => n), ...free];
  /** Every filling of the last few lanes, tried from a chance place, until one will do. */
  const fillings = deck.length ** reach;
  const from = Math.floor(random() * fillings);
  // Neighbours in the list are alike, so a large step that shares no factor visits all, mixed up.
  const step = stepThrough(fillings);
  for (let i = 0; i < fillings; i++) {
    let which = (from + i * step) % fillings;
    const last = Array.from({ length: reach }, () => {
      const n = deck[which % deck.length] as number;
      which = Math.floor(which / deck.length);
      return n;
    });
    const all = [...there, ...last].map((n) => ({ n }));
    if (!answerIn(all, problem, goal)) continue;
    const fresh = [...free, ...last].map((n, i) => ({
      id: nextId + i,
      n,
      lane: lanes[i] as number,
    }));
    return { rocks: [...rocks, ...fresh], nextId: nextId + fresh.length };
  }
  throw new Error(`No rocks can make ${goal}`);
}

const shared = (a: number, b: number): number => (b === 0 ? a : shared(b, a % b));
function stepThrough(count: number): number {
  let step = Math.max(Math.round(count * 0.618), 1);
  while (shared(step, count) !== 1) step++;
  return step;
}

export function newWave(problem: WaveProblem, seed: number): Wave {
  return {
    problem,
    ...refill(problem, [], problem.goals[0] ?? 0, 1, seed),
    ...{ chain: [], done: 0, slips: 0, here: 0, misses: 0 },
    ...{ outcome: 'aiming', last: null, seed },
  };
}

/** Points for a shot. A longer sum is worth more, and nothing is ever taken away. */
export const pointsFor = ({ rocks }: Shot) => 100 * rocks.length;

/**
 * How much of the gold number he has, for the ring and the sound. Numbers that multiply grow by
 * steps of their own, so that each rock counts there too.
 */
export const shareOf = (op: WaveProblem['op'], total: number, goal: number) =>
  op === 'add' ? total / goal : Math.log(Math.max(total, 1)) / Math.log(goal);

/** The sum as it stands, with a place for what is still to come: 7 + _ or 14 - 6 = 8. */
export function sumOf({ op, slots }: WaveProblem, numbers: number[], total?: number): string {
  const sign = op === 'add' ? '+' : '×';
  const places = total === undefined ? Math.max((slots ?? 0) - numbers.length, slots ? 0 : 1) : 0;
  const words = numbers.map((n, i) => {
    if (n < 0) return i === 0 ? `-${-n}` : ` - ${-n}`;
    return i === 0 ? `${n}` : ` ${sign} ${n}`;
  });
  const empty = Array.from({ length: places }, (_, i) =>
    i + numbers.length === 0 ? '_' : ` ${sign} _`,
  );
  return [...words, ...empty, ...(total === undefined ? [] : [` = ${total}`])].join('');
}

/** What this chain comes to: it still grows, or it fires, or it is too much or too little. */
function judge({ problem }: Wave, total: number, goal: number, size: number) {
  const { slots } = problem;
  if (slots) {
    if (size < slots) return 'aiming';
    return total === goal ? 'hit' : total > goal ? 'over' : 'under';
  }
  if (total === goal && size > 1) return 'hit';
  return total > goal ? 'over' : 'aiming';
}

export function waveStep(wave: Wave, event: WaveEvent): Wave {
  if (wave.outcome === 'right') return wave;
  const { problem, rocks, chain, done } = wave;
  if (!rocks.some(({ id }) => id === event.id)) return wave;
  // A second touch lets a rock go again, and that is never a slip.
  if (chain.includes(event.id)) {
    return { ...wave, chain: chain.filter((id) => id !== event.id), outcome: 'aiming' };
  }
  const grown = { ...wave, chain: [...chain, event.id] };
  const joined = chained(grown);
  const goal = goalOf(wave);
  const total = totalOf(
    problem.op,
    joined.map(({ n }) => n),
  );
  const outcome = judge(wave, total, goal, joined.length);
  if (outcome === 'aiming') return { ...grown, outcome };
  const last = { rocks: joined, total, goal };
  if (outcome !== 'hit') {
    const slips = wave.slips + 1;
    const misses = Math.max(slips - FORGIVEN, 0);
    return { ...wave, chain: [], slips, here: wave.here + 1, misses, outcome, last };
  }
  const left = rocks.filter(({ id }) => !joined.some((rock) => rock.id === id));
  const next = { ...wave, chain: [], done: done + 1, here: 0, last };
  if (done + 1 === problem.goals.length) return { ...next, rocks: left, outcome: 'right' };
  const seed = wave.seed + 7919;
  return { ...next, outcome, seed, ...refill(problem, left, goalOf(next), wave.nextId, seed) };
}

export type Blaster = Visit<Wave>;
export type BlasterEvent = WaveEvent | VisitEvent;

const rules: Rules<WaveProblem, Wave, WaveEvent> = {
  levels: blasterLevels,
  begin: newWave,
  step: waveStep,
};
export const blasterStep = (blaster: Blaster, event: BlasterEvent): Blaster =>
  visitStep(rules, blaster, event);

/** What to save after a touch: every shot, and every slip. Nothing while the chain still grows. */
export function blasterTryAt(
  blaster: Blaster,
  event: WaveEvent,
  seen: Seen,
): BlasterTry | undefined {
  const { pilot, round, level, puzzle: before } = blaster;
  if (!pilot || !before) return undefined;
  const after = waveStep(before, event);
  const { last, outcome } = after;
  if (!last || last === before.last) return undefined;
  const { op, slots } = before.problem;
  const cleared = outcome === 'right';
  return {
    ...seen,
    ...{ pilot, skill: 'totals', level, op, goal: last.goal },
    ...(slots && { slots }),
    rocks: before.rocks.map(({ n }) => n),
    answer: last.rocks.map(({ n }) => n),
    misses: before.here,
    slips: after.slips,
    cleared,
    finished: cleared && round === ROUNDS - 1 ? 'flight' : null,
  };
}

export const blasterTryRight = ({ op, goal, slots, answer }: BlasterTry) =>
  totalOf(op, answer) === goal && (!slots || answer.length === slots);

/** His level moves once for each wave, with what counts of its slips. */
export const blasterProgressFrom = (attempts: Attempt[]) =>
  visitProgress(
    blasterLevels satisfies Record<PilotId, unknown[]>,
    attempts
      .filter((attempt) => attempt.skill === 'totals')
      .filter(({ cleared }) => cleared)
      .map((attempt) => ({ ...attempt, misses: Math.max(attempt.slips - FORGIVEN, 0) })),
  );
