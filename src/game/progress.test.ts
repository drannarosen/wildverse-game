import { expect, test } from 'vitest';
import { levelsOf } from '../content/forgeLevels';
import { type Attempt, attemptSchema } from '../learning/attempt';
import { carefulMove } from './careful';
import {
  allFused,
  type Mission,
  type MissionEvent,
  missionStep,
  newMission,
  type PilotId,
  pilots,
} from './mission';
import { attemptAt, progressFrom } from './progress';
import { seededRandom } from './random';

/** Play like a child who is often right, saving every try, and look at each step. */
function play(seed: number, steps: number, look: (mission: Mission, saved: Attempt[]) => void) {
  const random = seededRandom(seed);
  const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)] as T;
  const saved: Attempt[] = [];
  let mission = newMission(seed);
  const press = (pilot: PilotId) => {
    const n = saved.length;
    const at = new Date(Date.UTC(2026, 11, 25) + n * 1000).toISOString();
    const attempt = attemptAt(mission, pilot, { id: `${at}-${n}`, at, hinted: false, ms: 900 });
    if (attempt) saved.push(attempt);
    mission = missionStep(mission, { type: 'fuse', pilot });
  };
  for (let step = 0; step < steps; step++) {
    const inside = pilots.filter((one) => mission.forges[one]?.outcome !== 'fused');
    const pilot = pick(inside);
    const forge = mission.forges[pilot];
    if (allFused(mission)) mission = missionStep(mission, { type: 'next' });
    else if (!forge) {
      if (mission.stage === 'awake') mission = missionStep(mission, { type: 'touchEgg' });
      for (const one of pilots) mission = missionStep(mission, { type: 'pin', pilot: one });
      mission = missionStep(mission, { type: 'choose', pilot: pick(pilots) });
    } else {
      const guess = { type: 'add', piece: pick(forge.problem.pieces) } as const;
      const move = random() < 0.05 ? guess : carefulMove(forge);
      if (move.type === 'fuse' || random() < 0.03) press(pilot);
      else mission = missionStep(mission, { ...move, pilot });
    }
    look(mission, saved);
  }
  return { mission, saved };
}

test('closing the game at any moment loses no level and no flight', () => {
  const levels = new Set<number>();
  for (let seed = 0; seed < 30; seed++) {
    play(seed, 400, (mission, saved) => {
      levels.add(mission.ladders.grant.level);
      const { ladders, flown, woken } = progressFrom(saved);
      expect(ladders).toEqual(mission.ladders);
      // A finished flight or star counts from the moment it fuses.
      if (allFused(mission)) return;
      expect(flown).toEqual(mission.stage === 'awake' ? [] : mission.flown);
      expect(woken).toBe(mission.woken);
    });
  }
  expect([...levels].sort()).toEqual(levelsOf('nuclei').map((_, level) => level));
});

test('every try is saved whole, wrong ones too', () => {
  const { saved } = play(4, 2000, () => {});
  expect(saved.map((attempt) => attemptSchema.parse(attempt))).toEqual(saved);
  expect(saved.some(({ misses }) => misses > 0)).toBe(true);
  for (const finished of ['flight', 'star', null]) {
    expect(saved.some((attempt) => attempt.finished === finished)).toBe(true);
  }
});

test('a returning pair starts where they stopped, once, and never in the middle of a game', () => {
  const ladders = {
    hayes: { level: 2, recent: [true], finding: false },
    grant: { level: 3, recent: [], finding: false },
  };
  const resume: MissionEvent = { type: 'resume', ladders, flown: [], woken: 2 };
  const back = missionStep(newMission(1), resume);
  expect(back).toMatchObject({ stage: 'sky', ladders, returning: true, woken: 2, placed: 2 });
  expect(missionStep(back, { ...resume, flown: ['grant'] })).toBe(back);
  const flying = missionStep(newMission(1), { type: 'choose', pilot: 'hayes' });
  expect(missionStep(flying, resume)).toBe(flying);
});

test('if both had flown, either badge leads straight to the shared fusion', () => {
  const { ladders } = newMission(1);
  const back = missionStep(newMission(1), {
    type: 'resume',
    ladders,
    flown: ['hayes', 'grant'],
    woken: 0,
  });
  for (const pilot of pilots) {
    const inside = missionStep(back, { type: 'choose', pilot });
    expect(inside.stage).toBe('together');
    expect(Object.keys(inside.forges)).toEqual(['hayes', 'grant']);
  }
});
