import { lapsLevels } from '../content/rhythmLevels';
import type { Attempt, LapsTry } from '../learning/attempt';
import { ROUNDS } from './mission';
import type { Seen } from './progress';
import {
  beatOf,
  type Laps,
  type LapsEvent,
  type LapsProblem,
  lapsStep,
  meetingBeat,
  newLaps,
} from './rhythm';
import { type Rules, type Visit, type VisitEvent, visitProgress, visitStep } from './visit';

/** TRAPPIST-1, where each puzzle is how many laps its worlds need to ring on one beat. */
export type Worlds = Visit<Laps>;
export type WorldsEvent = LapsEvent | VisitEvent;

const rules: Rules<LapsProblem, Laps, LapsEvent> = {
  levels: lapsLevels,
  begin: newLaps,
  step: lapsStep,
};
export const worldsStep = (worlds: Worlds, event: WorldsEvent): Worlds =>
  visitStep(rules, worlds, event);

/** What to save when the worlds are sent round. Nothing, while one of them has no laps. */
export function lapsTryAt(worlds: Worlds, seen: Seen): LapsTry | undefined {
  const { pilot, round, level, puzzle: before } = worlds;
  if (!pilot || !before || before.outcome === 'right') return undefined;
  const { outcome } = lapsStep(before, { type: 'send' });
  if (outcome === 'still') return undefined;
  const { every, beat, meeting, shown } = before.problem;
  return {
    ...seen,
    pilot,
    skill: 'multiples',
    level,
    every,
    ...(beat !== undefined && { beat }),
    ...(meeting !== undefined && { meeting }),
    shown,
    answer: before.laps,
    misses: before.misses,
    finished: outcome === 'right' && round === ROUNDS - 1 ? 'flight' : null,
  };
}

export const lapsTryRight = ({ every, beat, meeting, shown, answer }: LapsTry) => {
  const goal = meetingBeat({
    every,
    shown,
    ...(beat !== undefined && { beat }),
    ...(meeting !== undefined && { meeting }),
  });
  return every.every((beats, world) => beats * (answer[world] ?? 0) === goal);
};

export const lapsProgressFrom = (attempts: Attempt[]) =>
  visitProgress(
    lapsLevels,
    attempts.filter((attempt) => attempt.skill === 'multiples').filter(lapsTryRight),
  );

/** The flight, in seconds: a breath, one beat after another, and time to hear the last bell. */
export const FLIGHT = { lead: 0.4, beat: 0.36, tail: 0.9 };

export const beatAt = (seconds: number) => Math.max(seconds - FLIGHT.lead, 0) / FLIGHT.beat;
export const secondsAt = (beat: number) => FLIGHT.lead + beat * FLIGHT.beat;

const lastBeat = (laps: Laps) => Math.max(...laps.laps.map((_, world) => beatOf(laps, world)));
export const flightSeconds = (laps: Laps) => secondsAt(lastBeat(laps)) + FLIGHT.tail;

/** How many times this world has gone round by this beat. It stops after its last lap. */
export const turnsBy = (laps: Laps, world: number, beat: number) =>
  Math.min(beat, beatOf(laps, world)) / (laps.problem.every[world] ?? 1);

/** Every bell of the flight, and the beat it rings on. */
export const ringing = (laps: Laps): { world: number; beat: number }[] =>
  laps.laps.flatMap((count, world) =>
    Array.from({ length: count }, (_, lap) => ({
      world,
      beat: (lap + 1) * (laps.problem.every[world] ?? 0),
    })),
  );
