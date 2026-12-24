import { type ForgeSkill, levelsOf, sharedFusion } from '../content/forgeLevels';
import { orion } from '../content/orion';
import { type Ladder, levelFor, newLadder, replay } from '../learning/ladder';
import { type Forge, type ForgeEvent, forgeStep, newForge, type Problem } from './forge';
import { seededRandom } from './random';

export type PilotId = 'hayes' | 'grant';

/** Which skill each pilot practises in Star Forge. */
export const pilotSkill: Record<PilotId, ForgeSkill> = { hayes: 'counting', grant: 'nuclei' };

export const pilots = ['hayes', 'grant'] as const satisfies PilotId[];
export const brotherOf = (pilot: PilotId): PilotId => (pilot === 'hayes' ? 'grant' : 'hayes');

/** Problems in one flight. Short, because a brother is waiting for his turn. */
export const ROUNDS = 3;

/**
 * Each boy flies alone, then both wake the star together. `sky` is outside a sleeping star,
 * `forge` is one pilot inside it, `together` is both, and `awake` is outside a shining star,
 * with an egg.
 */
export type Mission = {
  stage: 'sky' | 'forge' | 'together' | 'awake';
  /** Who is flying alone. */
  pilot: PilotId | null;
  round: number;
  /** The level of a lone pilot's problem. Now and then it is below his own, to see something again. */
  level: number;
  /** One forge for each pilot who is inside the star. */
  forges: Partial<Record<PilotId, Forge>>;
  /** Who has already done his part for this star. */
  flown: PilotId[];
  eggTouched: boolean;
  /** Who wears the badge of a star pilot. It is earned by waking a first star together. */
  pinned: PilotId[];
  /** Have the boys played before today's visit? */
  returning: boolean;
  /** Stars the brothers have woken together, on every visit. */
  woken: number;
  /** How many of those have been put in the atlas. */
  placed: number;
  atlasOpen: boolean;
  ladders: Record<PilotId, Ladder>;
  seed: number;
};

export type MissionEvent =
  | (ForgeEvent & { pilot: PilotId })
  | { type: 'choose'; pilot: PilotId }
  | { type: 'next' }
  | { type: 'leave' }
  | { type: 'touchEgg' }
  | { type: 'pin'; pilot: PilotId }
  | { type: 'openAtlas' }
  | { type: 'closeAtlas' }
  | ({ type: 'resume' } & Pick<Mission, 'ladders' | 'flown' | 'woken'>);

export const newMission = (seed: number): Mission => ({
  stage: 'sky',
  pilot: null,
  round: 0,
  level: 0,
  forges: {},
  flown: [],
  eggTouched: false,
  pinned: [],
  returning: false,
  woken: 0,
  placed: 0,
  atlasOpen: false,
  ladders: { hayes: newLadder, grant: newLadder },
  seed,
});

/** Is everyone who is inside the star done with his problem? */
export const allFused = ({ forges }: Mission) => {
  const inside = Object.values(forges);
  return inside.length > 0 && inside.every((forge) => forge.outcome === 'fused');
};

/** Whose badge is waiting for his touch. They come once the egg has been touched. */
export const toPin = ({ stage, eggTouched, pinned }: Mission): PilotId[] =>
  stage === 'awake' && eggTouched ? pilots.filter((pilot) => !pinned.includes(pilot)) : [];

/** Which of Orion's stars is outside: the one just woken, or the next to wake. */
export const starOutside = ({ stage, woken }: Mission) =>
  (stage === 'awake' ? woken - 1 : woken) % orion.length;

/** How awake the star is, from 0 to 1. Each boy brings it part of the way. */
export function glowOf(mission: Mission): number {
  const { stage, flown, pilot, round } = mission;
  const each = 0.4;
  if (stage === 'awake') return 1;
  const flying = stage === 'forge' && pilot && !flown.includes(pilot);
  const now = flying ? (round + (allFused(mission) ? 1 : 0)) / ROUNDS : 0;
  const last = stage === 'together' && allFused(mission) ? 0.2 : 0;
  return each * (flown.length + now) + last;
}

/** A problem at this level, different from the last one whenever the level has a choice. */
export function makeProblem(
  skill: ForgeSkill,
  level: number,
  random: () => number,
  last?: Problem,
) {
  const { goals, pieces, places } = levelsOf(skill)[level] ?? {
    goals: [],
    pieces: [],
    places: false,
  };
  const name = ({ goal, start, slots }: Pick<Problem, 'goal' | 'start' | 'slots'>) =>
    [goal, start, slots?.count].join(' from ');
  const same = (a: Pick<Problem, 'goal' | 'start' | 'slots'>) => last && name(a) === name(last);
  const fresh = goals.filter((goal) => !same(goal));
  const choices = fresh.length > 0 ? fresh : goals;
  const pick = choices[Math.floor(random() * choices.length)];
  if (!pick) throw new Error(`Star Forge has no level ${level} for ${skill}`);
  return { ...pick, pieces, places };
}

export function missionStep(mission: Mission, event: MissionEvent): Mission {
  const { stage, pilot, forges, ladders } = mission;
  const outside = stage === 'sky' || stage === 'awake';
  // The atlas covers everything else until it is closed.
  if (mission.atlasOpen) {
    if (event.type !== 'closeAtlas') return mission;
    return { ...mission, atlasOpen: false, placed: mission.woken };
  }
  switch (event.type) {
    case 'choose': {
      if (!outside) return mission;
      // The egg is what they came for, so nobody flies past it by accident.
      if (stage === 'awake' && !mission.eggTouched) return mission;
      if (toPin(mission).length > 0) return mission;
      // Both flew before the game was last closed, so only the shared fusion is left.
      if (stage === 'sky' && mission.flown.length === pilots.length) return joinUp(mission);
      const seed = mission.seed + 1;
      const random = seededRandom(seed);
      const level = levelFor(ladders[event.pilot], 0, random);
      const problem = makeProblem(pilotSkill[event.pilot], level, random);
      return {
        ...mission,
        seed,
        stage: 'forge',
        pilot: event.pilot,
        round: 0,
        level,
        forges: { [event.pilot]: newForge(problem) },
        // After a star has woken, the next flight is to a new one.
        flown: stage === 'awake' ? [] : mission.flown,
        eggTouched: false,
      };
    }
    case 'resume': {
      // Only before anyone has flown. If the save loads late, the game in progress carries on.
      const untouched = stage === 'sky' && mission.flown.length === 0 && !mission.returning;
      if (!untouched) return mission;
      const { ladders, flown, woken } = event;
      // Whoever has woken a star has his badge, so nothing about it needs saving.
      const pinned = woken > 0 ? [...pilots] : [];
      return { ...mission, ladders, flown, woken, pinned, placed: woken, returning: true };
    }
    case 'leave':
      // What he had in the forge is let go of. Whoever has flown to this star already has still flown.
      if (outside) return mission;
      return { ...mission, stage: 'sky', pilot: null, round: 0, forges: {} };
    case 'touchEgg':
      return stage === 'awake' ? { ...mission, eggTouched: true } : mission;
    case 'pin': {
      if (!toPin(mission).includes(event.pilot)) return mission;
      const has = (one: PilotId) => one === event.pilot || mission.pinned.includes(one);
      return { ...mission, pinned: pilots.filter(has) };
    }
    case 'openAtlas':
      return outside && mission.woken > 0 ? { ...mission, atlasOpen: true } : mission;
    case 'closeAtlas':
      return mission;
    case 'next':
      return allFused(mission) ? next(mission) : mission;
    default: {
      const forge = forges[event.pilot];
      if (!forge) return mission;
      const after = forgeStep(forge, event);
      const moved = { ...mission, forges: { ...forges, [event.pilot]: after } };
      if (after.outcome !== 'fused' || forge.outcome === 'fused') return moved;
      // The shared fusion is easy on purpose, so it says nothing about a boy's level.
      if (stage === 'together') return moved;
      const top = levelsOf(pilotSkill[event.pilot]).length - 1;
      const { misses } = after;
      const ladder = replay(ladders[event.pilot], { level: mission.level, misses }, top);
      return { ...moved, ladders: { ...ladders, [event.pilot]: ladder } };
    }
  }

  function next(done: Mission): Mission {
    if (stage === 'together' || !pilot) {
      return { ...done, stage: 'awake', pilot: null, forges: {}, woken: done.woken + 1 };
    }
    const round = done.round + 1;
    if (round < ROUNDS) {
      const seed = done.seed + 1;
      const last = forges[pilot]?.problem;
      const { level } = ladders[pilot];
      const problem = makeProblem(pilotSkill[pilot], level, seededRandom(seed), last);
      return { ...done, seed, round, level, forges: { [pilot]: newForge(problem) } };
    }
    const flown = pilots.filter((one) => one === pilot || done.flown.includes(one));
    const back: Mission = { ...done, pilot: null, round: 0, flown, forges: {} };
    if (flown.length < pilots.length) return { ...back, stage: 'sky' };
    return joinUp(back);
  }
}

/** Both have flown, so both are inside the star, each with his own half. */
function joinUp(mission: Mission): Mission {
  const { ladders } = mission;
  const problems = sharedFusion({ counting: ladders.hayes.level, nuclei: ladders.grant.level });
  return {
    ...mission,
    stage: 'together',
    pilot: null,
    round: 0,
    forges: {
      hayes: newForge(problems[pilotSkill.hayes]),
      grant: newForge(problems[pilotSkill.grant]),
    },
  };
}
