import { ringLevels } from '../content/rhythmLevels';
import type { Attempt, BellTry } from '../learning/attempt';
import { ROUNDS } from './mission';
import type { Seen } from './progress';
import { bellFor, newRing, type Ring, type RingEvent, type RingProblem, ringStep } from './rhythm';
import { type Rules, type Visit, type VisitEvent, visitProgress, visitStep } from './visit';

/** Jupiter, where each puzzle is a ring of bells round Io's orbit. */
export type Bells = Visit<Ring>;
export type BellsEvent = RingEvent | VisitEvent;

/** Both brothers begin with the same rings. */
const bothLevels = { hayes: ringLevels, grant: ringLevels };
const rules: Rules<RingProblem, Ring, RingEvent> = {
  levels: bothLevels,
  begin: newRing,
  step: ringStep,
};
export const bellsStep = (bells: Bells, event: BellsEvent): Bells => visitStep(rules, bells, event);

/** What to save when Io is sent round. Nothing, if he is only listening. */
export function bellTryAt(bells: Bells, seen: Seen): BellTry | undefined {
  const { pilot, round, level } = bells;
  // Sending first drops any wrong bells that were still falling.
  const before = bellsStep(bells, { type: 'settle' }).puzzle;
  if (!pilot || !before || before.outcome === 'right') return undefined;
  const { outcome } = ringStep(before, { type: 'send' });
  if (outcome === 'gaps') return undefined;
  const { unit, places, empty } = before.problem;
  return {
    ...seen,
    pilot,
    skill: 'patterns',
    level,
    unit,
    places,
    empty,
    answer: before.hung,
    misses: before.misses,
    finished: outcome === 'right' && round === ROUNDS - 1 ? 'flight' : null,
  };
}

export const bellTryRight = ({ unit, places, empty, answer }: BellTry) =>
  empty.every((place, i) => answer[i] === bellFor({ unit, places, empty, bells: [] }, place));

export const bellProgressFrom = (attempts: Attempt[]) =>
  visitProgress(
    bothLevels,
    attempts.filter((attempt) => attempt.skill === 'patterns').filter(bellTryRight),
  );

/** Io's lap, in seconds: flying up to its orbit, from each bell to the next, and back to rest. */
export const LAP = { join: 0.7, beat: 0.58, leave: 0.7 };

export const lapSeconds = (places: number) => LAP.join + places * LAP.beat + LAP.leave;
/** When Io reaches this place. */
export const ringsAt = (place: number) => LAP.join + (place + 0.5) * LAP.beat;
