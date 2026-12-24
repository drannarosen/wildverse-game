import { describe, expect, test } from 'vitest';
import { levelsOf } from '../content/forgeLevels';
import { carefulMove } from './careful';
import { sum } from './forge';
import {
  allFused,
  brotherOf,
  glowOf,
  type Mission,
  type MissionEvent,
  missionStep,
  newMission,
  type PilotId,
  pilots,
  ROUNDS,
  starOutside,
  toPin,
} from './mission';

/** Solve one pilot's problem without a slip. */
function solve(mission: Mission, pilot: PilotId): Mission {
  let now = mission;
  for (
    let forge = now.forges[pilot];
    forge && forge.outcome !== 'fused';
    forge = now.forges[pilot]
  ) {
    now = missionStep(now, { ...carefulMove(forge), pilot });
  }
  return now;
}

/** After a star has woken, the egg comes before the next flight, and the first time their badges. */
const choose = (mission: Mission, pilot: PilotId) =>
  (
    [
      { type: 'touchEgg' },
      ...pilots.map((one) => ({ type: 'pin', pilot: one }) as const),
      { type: 'choose', pilot },
    ] satisfies MissionEvent[]
  ).reduce(missionStep, mission);

const fly = (mission: Mission, pilot: PilotId) => {
  let now = choose(mission, pilot);
  for (let round = 0; round < ROUNDS; round++) {
    now = missionStep(solve(now, pilot), { type: 'next' });
  }
  return now;
};

const wake = (mission: Mission, first: PilotId) => {
  let now = fly(fly(mission, first), brotherOf(first));
  for (const pilot of pilots) now = solve(now, pilot);
  return missionStep(now, { type: 'next' });
};

test.each(pilots)('the brothers can wake star after star when %s goes first', (first) => {
  for (let seed = 0; seed < 40; seed++) {
    let mission = newMission(seed * 1000);
    for (let star = 0; star < 6; star++) {
      mission = wake(mission, first);
      expect(mission).toMatchObject({ stage: 'awake', flown: ['hayes', 'grant'], forges: {} });
    }
    expect(mission.ladders).toMatchObject({
      hayes: { level: levelsOf('counting').length - 1 },
      grant: { level: levelsOf('nuclei').length - 1 },
    });
  }
});

describe('the last great fusion', () => {
  const both = fly(fly(newMission(3), 'grant'), 'hayes');

  test('needs a flight from each brother first', () => {
    const half = fly(newMission(3), 'grant');
    expect(half).toMatchObject({ stage: 'sky', flown: ['grant'] });
    expect(fly(half, 'grant')).toMatchObject({ stage: 'sky', flown: ['grant'] });
    expect(both.stage).toBe('together');
  });

  test.each(pilots)('waits for both, in either order: %s first', (first) => {
    const one = solve(both, first);
    expect(allFused(one)).toBe(false);
    expect(missionStep(one, { type: 'next' })).toBe(one);
    const two = solve(one, brotherOf(first));
    expect(allFused(two)).toBe(true);
    expect(missionStep(two, { type: 'next' }).stage).toBe('awake');
  });

  test('one brother cannot touch the other brother’s half', () => {
    const { forges } = missionStep(both, { type: 'add', piece: 1, pilot: 'hayes' });
    expect(forges.grant).toBe(both.forges.grant);
    expect(forges.hayes?.loaded).toEqual([1]);
  });

  test('is real physics at every level: carbon, and four hydrogens for each helium', () => {
    for (let counting = 0; counting < 4; counting++) {
      for (let nuclei = 0; nuclei < levelsOf('nuclei').length; nuclei++) {
        const ladders = {
          hayes: { level: counting, recent: [], finding: false },
          grant: { level: nuclei, recent: [], finding: false },
        };
        const { forges } = fly({ ...both, stage: 'sky', flown: ['hayes'], ladders }, 'grant');
        expect(sum(forges.hayes?.problem.goal ?? []) % 4).toBe(0);
        expect(forges.grant?.problem.goal).toEqual([12]);
      }
    }
  });
});

test('a first flight without a slip meets a harder problem every time', () => {
  for (const pilot of pilots) {
    let now = missionStep(newMission(6), { type: 'choose', pilot });
    const levels = [];
    for (let round = 0; round < ROUNDS; round++) {
      levels.push(now.ladders[pilot].level);
      now = missionStep(solve(now, pilot), { type: 'next' });
    }
    expect(levels).toEqual([0, 1, 2]);
    expect(now.ladders[pilot].level).toBe(3);
  }
});

test('the shared fusion moves no levels, since it is easy on purpose', () => {
  const both = fly(fly(newMission(3), 'grant'), 'hayes');
  const missed = missionStep(both, { type: 'fuse', pilot: 'grant' });
  expect(solve(solve(missed, 'grant'), 'hayes').ladders).toEqual(both.ladders);
});

test('the star only ever grows brighter, until the next star', () => {
  let mission = newMission(8);
  const seen = [glowOf(mission)];
  const step = (after: Mission) => {
    mission = after;
    seen.push(glowOf(mission));
  };
  for (const pilot of pilots) {
    step(missionStep(mission, { type: 'choose', pilot }));
    for (let round = 0; round < ROUNDS; round++) {
      step(solve(mission, pilot));
      step(missionStep(mission, { type: 'next' }));
    }
  }
  for (const pilot of pilots) step(solve(mission, pilot));
  step(missionStep(mission, { type: 'next' }));
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  expect(seen[0]).toBe(0);
  expect(seen.at(-1)).toBe(1);
  expect(glowOf(choose(mission, 'hayes'))).toBe(0);
});

test('one brother playing never moves the other brother', () => {
  const mission = fly(newMission(1), 'grant');
  expect(mission.ladders.hayes).toEqual(newMission(1).ladders.hayes);
});

describe('leaving in the middle', () => {
  const inside = missionStep(newMission(3), { type: 'choose', pilot: 'grant' });

  test('goes back outside, and either brother can fly in', () => {
    const out = missionStep(solve(inside, 'grant'), { type: 'leave' });
    expect(out).toMatchObject({ stage: 'sky', pilot: null, round: 0, forges: {}, flown: [] });
    expect(missionStep(out, { type: 'choose', pilot: 'hayes' }).pilot).toBe('hayes');
    expect(missionStep(out, { type: 'leave' })).toBe(out);
  });

  test('keeps what was learned, and who has flown', () => {
    const last = { ...inside, flown: ['hayes'] as PilotId[] };
    expect(missionStep(last, { type: 'leave' })).toMatchObject({
      flown: ['hayes'],
      ladders: last.ladders,
    });
    const both: Mission = { ...newMission(3), flown: ['hayes', 'grant'] };
    const together = missionStep(both, { type: 'choose', pilot: 'hayes' });
    const out = missionStep(together, { type: 'leave' });
    expect(out).toMatchObject({ stage: 'sky', flown: ['hayes', 'grant'] });
    expect(missionStep(out, { type: 'choose', pilot: 'grant' }).stage).toBe('together');
  });
});

test('the same problem never comes twice in a row', () => {
  let now = missionStep(newMission(5), { type: 'choose', pilot: 'hayes' });
  for (let round = 1; round < ROUNDS; round++) {
    const last = now.forges.hayes?.problem;
    now = missionStep(solve(now, 'hayes'), { type: 'next' });
    expect(now.forges.hayes?.problem).not.toEqual(last);
  }
});

test('the same seed and moves give the same mission', () => {
  expect(wake(newMission(9), 'grant')).toEqual(wake(newMission(9), 'grant'));
});

test('nobody flies past the egg before it is touched', () => {
  const awake = wake(newMission(3), 'hayes');
  for (const pilot of pilots) {
    expect(missionStep(awake, { type: 'choose', pilot })).toBe(awake);
    expect(choose(awake, pilot)).toMatchObject({ stage: 'forge', pilot, eggTouched: false });
  }
});

describe('their badges', () => {
  const awake = wake(newMission(3), 'hayes');
  const touched = missionStep(awake, { type: 'touchEgg' });
  const pin = (mission: Mission, pilot: PilotId) => missionStep(mission, { type: 'pin', pilot });

  test('come after the egg of their first star, and no sooner', () => {
    for (const early of [newMission(3), fly(newMission(3), 'grant'), awake]) {
      expect(toPin(early)).toEqual([]);
      expect(pin(early, 'hayes')).toBe(early);
    }
    expect(toPin(touched)).toEqual(['hayes', 'grant']);
  });

  test.each(pilots)('%s may pin his first, and nobody flies until both have theirs', (first) => {
    const one = pin(touched, first);
    expect(toPin(one)).toEqual([brotherOf(first)]);
    expect(pin(one, first)).toBe(one);
    for (const waiting of [touched, one]) {
      expect(missionStep(waiting, { type: 'choose', pilot: first })).toBe(waiting);
    }
    const both = pin(one, brotherOf(first));
    expect(both.pinned).toEqual(['hayes', 'grant']);
    expect(missionStep(both, { type: 'choose', pilot: first }).stage).toBe('forge');
  });

  test('are given once, and kept', () => {
    const second = missionStep(wake(awake, 'grant'), { type: 'touchEgg' });
    expect(second).toMatchObject({ woken: 2, pinned: ['hayes', 'grant'] });
    expect(toPin(second)).toEqual([]);
  });

  test('are there on every later visit, because the save knows of their star', () => {
    const { ladders } = newMission(3);
    const back = (woken: number) =>
      missionStep(newMission(3), { type: 'resume', ladders, flown: [], woken }).pinned;
    expect(back(0)).toEqual([]);
    expect(back(1)).toEqual(['hayes', 'grant']);
  });
});

describe('the star atlas', () => {
  const awake = wake(newMission(3), 'hayes');
  const opened = missionStep(awake, { type: 'openAtlas' });

  test('counts a star once both brothers have woken it, and no sooner', () => {
    expect(fly(fly(newMission(3), 'grant'), 'hayes').woken).toBe(0);
    expect(awake).toMatchObject({ woken: 1, placed: 0 });
    expect(wake(awake, 'grant')).toMatchObject({ woken: 2, placed: 0 });
  });

  test('opens only outside a star, once there is a star to see', () => {
    expect(opened).toMatchObject({ stage: 'awake', atlasOpen: true, placed: 0 });
    for (const closed of [newMission(3), choose(awake, 'hayes')]) {
      expect(missionStep(closed, { type: 'openAtlas' })).toBe(closed);
    }
  });

  test('closing it puts the new star in its place, and changes nothing else', () => {
    const closed = missionStep(opened, { type: 'closeAtlas' });
    expect(closed).toEqual({ ...awake, placed: 1 });
    expect(missionStep(closed, { type: 'closeAtlas' })).toBe(closed);
  });

  test('nothing behind it can be touched', () => {
    expect(missionStep(opened, { type: 'choose', pilot: 'grant' })).toBe(opened);
    expect(missionStep(opened, { type: 'touchEgg' })).toBe(opened);
  });

  test('the star outside is the next one to wake, or the one just woken', () => {
    expect(starOutside(newMission(3))).toBe(0);
    expect(starOutside(awake)).toBe(0);
    expect(starOutside(choose(awake, 'hayes'))).toBe(1);
    // After the last one the first goes out again: Darcy finds another button.
    expect(starOutside({ ...newMission(3), woken: 7 })).toBe(0);
    expect(starOutside({ ...awake, woken: 7 })).toBe(6);
  });
});
