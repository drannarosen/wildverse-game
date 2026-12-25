import type { Attempt } from '../learning/attempt';
import { type Ladder, levelFor, newLadder, replay } from '../learning/ladder';
import { type PilotId, ROUNDS } from './mission';
import { seededRandom } from './random';

/** One puzzle of Orbit Rhythm, whichever it is. */
type Puzzle<P> = { problem: P; misses: number; outcome: string };

/**
 * A visit to a place away from the star. `waiting` is for a pilot to choose, `playing` is one of
 * his puzzles, and `shining` is after his last one. The finished puzzle stays to be looked at.
 */
export type Visit<S> = {
  stage: 'away' | 'waiting' | 'playing' | 'shining';
  pilot: PilotId | null;
  round: number;
  puzzle: S | null;
  /** The level of this puzzle. Now and then it is below his own, to see something again. */
  level: number;
  ladders: Record<PilotId, Ladder>;
  /** Flights the brothers have finished here, on every visit. */
  flights: number;
  seed: number;
};

export type VisitProgress = Pick<Visit<unknown>, 'ladders' | 'flights'>;

export type VisitEvent =
  | { type: 'visit' }
  | { type: 'leave' }
  | { type: 'choose'; pilot: PilotId }
  | { type: 'next' }
  | ({ type: 'resume' } & VisitProgress);

/** What makes one place differ from another. */
export type Rules<P, S extends Puzzle<P>, E> = {
  /** Each boy's problems, easiest level first. */
  levels: Record<PilotId, P[][]>;
  /** `seed` is for a place where chance goes on during a puzzle. */
  begin: (problem: P, seed: number) => S;
  step: (puzzle: S, event: E) => S;
};

/**
 * The worlds, or Io, are on their way round. `start` is by the clock of `performance.now()`. It is
 * `sent` if he set it going, and not if he only hears the puzzle.
 */
export type Flight = { start: number; sent: boolean };

export const newVisit = (seed: number): Visit<never> => ({
  stage: 'away',
  pilot: null,
  round: 0,
  puzzle: null,
  level: 0,
  ladders: { hayes: newLadder, grant: newLadder },
  flights: 0,
  seed,
});

/** How far this flight has come, from 0 to 1. Every puzzle solved adds to it. */
export function litOf({ stage, round, puzzle }: Visit<Puzzle<unknown>>): number {
  if (stage === 'shining') return 1;
  return stage === 'playing' ? (round + (puzzle?.outcome === 'right' ? 1 : 0)) / ROUNDS : 0;
}

/** A problem at this level, never the same one twice running. */
function pick<P>(levels: P[][], level: number, random: () => number, last?: P): P {
  const choices = (levels[level] ?? []).filter((problem) => problem !== last);
  const problem = choices[Math.floor(random() * choices.length)];
  if (!problem) throw new Error(`There is no problem for level ${level}`);
  return problem;
}

export function visitStep<P, S extends Puzzle<P>, E extends { type: string }>(
  rules: Rules<P, S, E>,
  visit: Visit<S>,
  event: VisitEvent | E,
): Visit<S> {
  const { stage, pilot, puzzle, round, ladders } = visit;
  const begin = (who: PilotId, round: number, last?: P): Visit<S> => {
    const seed = visit.seed + 1;
    const random = seededRandom(seed);
    const level = levelFor(ladders[who], round, random);
    const puzzle = rules.begin(pick(rules.levels[who], level, random, last), seed);
    return { ...visit, seed, stage: 'playing', pilot: who, round, level, puzzle };
  };
  // The compiler cannot see that a puzzle's own events have other names than these.
  const own = event as VisitEvent;
  switch (own.type) {
    case 'visit':
      return stage === 'away' ? { ...visit, stage: 'waiting' } : visit;
    case 'leave':
      return { ...visit, stage: 'away', pilot: null, round: 0, puzzle: null };
    case 'choose':
      return stage === 'waiting' || stage === 'shining' ? begin(own.pilot, 0) : visit;
    case 'resume': {
      // If the save loads late, a game already in progress carries on.
      const untouched = pilot === null && visit.flights === 0;
      return untouched ? { ...visit, ladders: own.ladders, flights: own.flights } : visit;
    }
    case 'next':
      if (!pilot || puzzle?.outcome !== 'right') return visit;
      if (round + 1 < ROUNDS) return begin(pilot, round + 1, puzzle.problem);
      return { ...visit, stage: 'shining', pilot: null, round: 0, flights: visit.flights + 1 };
    default: {
      if (!pilot || !puzzle) return visit;
      const after = rules.step(puzzle, event as E);
      if (after.outcome !== 'right' || puzzle.outcome === 'right') {
        return { ...visit, puzzle: after };
      }
      const top = rules.levels[pilot].length - 1;
      const ladder = replay(ladders[pilot], { level: visit.level, misses: after.misses }, top);
      return { ...visit, puzzle: after, ladders: { ...ladders, [pilot]: ladder } };
    }
  }
}

/** Replay the tries that were right, oldest first. */
export function visitProgress(
  levels: Record<PilotId, unknown[]>,
  right: Pick<Attempt, 'pilot' | 'level' | 'misses' | 'finished'>[],
): VisitProgress {
  const ladders: Record<PilotId, Ladder> = { hayes: newLadder, grant: newLadder };
  for (const attempt of right) {
    const { pilot } = attempt;
    ladders[pilot] = replay(ladders[pilot], attempt, levels[pilot].length - 1);
  }
  return { ladders, flights: right.filter(({ finished }) => finished).length };
}
