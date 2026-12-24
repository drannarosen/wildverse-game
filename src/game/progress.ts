import { levelsOf } from '../content/forgeLevels';
import type { Attempt, ForgeTry } from '../learning/attempt';
import { type Ladder, newLadder, replay } from '../learning/ladder';
import { sum } from './forge';
import {
  allFused,
  type Mission,
  missionStep,
  type PilotId,
  pilotSkill,
  pilots,
  ROUNDS,
} from './mission';

export type Seen = Pick<Attempt, 'id' | 'at' | 'hinted' | 'ms'>;

/** What to save when a pilot presses Fuse, or nothing if he has no forge to fuse. */
export function attemptAt(mission: Mission, pilot: PilotId, seen: Seen): ForgeTry | undefined {
  const forge = mission.forges[pilot];
  if (!forge || forge.outcome === 'fused') return undefined;
  const after = missionStep(mission, { type: 'fuse', pilot });
  const together = mission.stage === 'together';
  const done = allFused(after);
  return {
    ...seen,
    pilot,
    skill: pilotSkill[pilot],
    level: together ? mission.ladders[pilot].level : mission.level,
    goal: forge.problem.goal,
    start: forge.problem.start,
    ...(forge.problem.slots && { slots: forge.problem.slots }),
    answer: forge.loaded,
    misses: forge.misses,
    together,
    finished: !done ? null : together ? 'star' : mission.round === ROUNDS - 1 ? 'flight' : null,
  };
}

export const forgeTryRight = ({ goal, start, slots, answer }: ForgeTry) =>
  sum(start) + sum(answer) === sum(goal) && (!slots || answer.length === slots.count);

export type Progress = Pick<Mission, 'ladders' | 'flown' | 'woken'>;

/** Replay every try, oldest first: each boy's level, who has flown to this star, and stars woken. */
export function progressFrom(attempts: Attempt[]): Progress {
  const ladders: Record<PilotId, Ladder> = { hayes: newLadder, grant: newLadder };
  let flown: PilotId[] = [];
  let woken = 0;
  for (const attempt of attempts) {
    if (attempt.skill !== 'counting' && attempt.skill !== 'nuclei') continue;
    const { pilot, skill, together, finished } = attempt;
    if (!forgeTryRight(attempt)) continue;
    if (!together) {
      ladders[pilot] = replay(ladders[pilot], attempt, levelsOf(skill).length - 1);
    }
    if (finished === 'star') {
      flown = [];
      woken++;
    } else if (finished === 'flight') {
      flown = pilots.filter((one) => one === pilot || flown.includes(one));
    }
  }
  return { ladders, flown, woken };
}
