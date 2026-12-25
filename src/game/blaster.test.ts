import { describe, expect, test } from 'vitest';
import { blasterLevels, SHOTS } from '../content/blasterLevels';
import { attemptSchema } from '../learning/attempt';
import {
  answerIn,
  type Blaster,
  blasterProgressFrom,
  blasterStep,
  blasterTryAt,
  goalOf,
  hintFor,
  LANES,
  newWave,
  pointsFor,
  shareOf,
  sumOf,
  totalOf,
  type Wave,
  type WaveProblem,
  waveStep,
} from './blaster';
import { ROUNDS } from './mission';
import { seededRandom } from './random';
import { newVisit } from './visit';

const ten: WaveProblem = { op: 'add', goals: [10, 10], deck: [1, 2, 3, 4, 5, 6, 7, 8, 9] };
/** A wave with exactly these rocks. The id of each is its place in the list, from 1. */
const wave = (numbers: number[], problem: WaveProblem = ten): Wave => ({
  ...newWave(problem, 1),
  rocks: numbers.map((n, i) => ({ id: i + 1, n, lane: i })),
  nextId: 100,
});
const touch = (from: Wave, ...ids: number[]) =>
  ids.reduce((now, id) => waveStep(now, { type: 'touch', id }), from);

test('the blaster fires as soon as the rocks make the number, in any way and any order', () => {
  const rocks = [7, 5, 3, 2, 9];
  for (const ids of [
    [1, 3],
    [3, 1],
    [2, 3, 4],
    [4, 2, 3],
  ]) {
    const hit = touch(wave(rocks), ...ids);
    expect(hit).toMatchObject({ outcome: 'hit', done: 1, chain: [], misses: 0, slips: 0 });
    expect(hit.last).toMatchObject({ total: 10, goal: 10 });
    for (const id of ids) expect(hit.rocks.map((rock) => rock.id)).not.toContain(id);
    expect(hit.rocks).toHaveLength(LANES);
  }
});

test('too much lets every rock go, and nothing is lost', () => {
  const before = wave([7, 5, 3, 2, 9]);
  const over = touch(before, 1, 2);
  expect(over).toMatchObject({ outcome: 'over', chain: [], done: 0, slips: 1, here: 1 });
  expect(over.last).toMatchObject({ total: 12, goal: 10 });
  expect(over.rocks).toEqual(before.rocks);
});

test('a second touch lets a rock go, and is no slip', () => {
  expect(touch(wave([7, 5, 3]), 1, 1)).toMatchObject({ chain: [], outcome: 'aiming', slips: 0 });
  expect(touch(wave([7, 5, 3]), 2, 1 + 2, 2)).toMatchObject({ chain: [3], slips: 0 });
});

test('one slip in a wave is forgiven, and a second one counts', () => {
  const once = touch(wave([7, 5, 3, 2, 9]), 1, 2);
  expect(once.misses).toBe(0);
  expect(touch(once, 1, 5).misses).toBe(1);
});

test('with a number of rocks to use, only so many fire', () => {
  const three = { ...ten, slots: 3 };
  // 7 and 3 are ten already, but there is a third to come.
  expect(touch(wave([7, 3, 5, 2], three), 1, 2)).toMatchObject({ outcome: 'aiming' });
  expect(touch(wave([7, 3, 5, 2], three), 1, 2, 3)).toMatchObject({ outcome: 'over' });
  expect(touch(wave([7, 3, 5, 2], three), 2, 3, 4)).toMatchObject({ outcome: 'hit' });
  expect(touch(wave([1, 3, 5, 2], three), 1, 2, 4)).toMatchObject({ outcome: 'under' });
});

test('a red rock takes away, before or after the other', () => {
  const minus: WaveProblem = { op: 'add', goals: [8, 5], deck: [10, 14, 13, -5, -6], slots: 2 };
  for (const ids of [
    [1, 2],
    [2, 1],
  ]) {
    expect(touch(wave([14, -6, 13], minus), ...ids)).toMatchObject({ outcome: 'hit' });
  }
});

test('when rocks multiply, three fours are twelve', () => {
  const times: WaveProblem = { op: 'times', goals: [12, 6], deck: [2, 3, 4] };
  expect(touch(wave([4, 3, 2], times), 1, 2).last).toMatchObject({ total: 12 });
  expect(touch(wave([2, 3, 2], times), 1, 2, 3)).toMatchObject({ outcome: 'hit' });
  // One rock that is the number itself would be no sum at all.
  expect(touch(wave([12, 3], times), 1)).toMatchObject({ outcome: 'aiming' });
});

const every = blasterLevels.hayes.map((level, i) => ({ level, name: `level ${i}` }));

describe.each(every)('$name', ({ level }) => {
  test('has more than one wave, each with a shot for every mouse', () => {
    expect(level.length).toBeGreaterThan(1);
    for (const { goals, deck, slots } of level) {
      expect(goals).toHaveLength(SHOTS);
      // One rock may not be the gold number itself, unless he is told to use two or three.
      if (!slots) expect(Math.max(...deck)).toBeLessThan(Math.min(...goals));
    }
  });

  test('can always be played on, whatever rocks he uses', () => {
    for (const [which, problem] of level.entries()) {
      for (let seed = 0; seed < 12; seed++) {
        const random = seededRandom(seed * 31 + which);
        let now = newWave(problem, seed * 1000 + which);
        while (now.outcome !== 'right') {
          expect(now.rocks.map(({ lane }) => lane).sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
          expect(new Set(now.rocks.map(({ id }) => id)).size).toBe(LANES);
          // He does not always see the first answer there is.
          const mixed = now.rocks.toSorted(() => random() - 0.5);
          const answer = answerIn(mixed, problem, goalOf(now));
          if (!answer) throw new Error(`stuck at ${goalOf(now)}`);
          now = touch(now, ...answer.map(({ id }) => id));
          expect(['hit', 'right']).toContain(now.outcome);
        }
        expect(now).toMatchObject({ slips: 0, misses: 0, done: SHOTS });
      }
    }
  });
});

/** From here, touch only what the hint says, and give the slips that came of it. */
function followed(from: Wave): number {
  let now = from;
  for (let i = 0; i < 12; i++) {
    const id = hintFor(now);
    if (id === null) throw new Error(`no hint at ${goalOf(now)}`);
    const next = waveStep(now, { type: 'touch', id });
    if (next.done > from.done) return next.slips - from.slips;
    if (next.slips > from.slips) return next.slips - from.slips;
    now = next;
  }
  throw new Error('the hints go round in circles');
}

test('a hint leads on from the rocks he holds, or says which one to let go', () => {
  // 5 is no use here: 7 and 3 are the only way.
  expect(hintFor(wave([7, 3, 5, 9, 9]))).toBe(1);
  expect(hintFor(touch(wave([7, 3, 5, 9, 9]), 2))).toBe(1);
  expect(hintFor(touch(wave([7, 3, 5, 9, 9]), 3))).toBe(3);
  // 7 and 3 come first in the list, but he holds 5, and 5 wants the other 5.
  expect(hintFor(touch(wave([7, 3, 5, 5]), 3))).toBe(4);
});

describe.each(every)('the hints of $name', ({ level }) => {
  test('never cause a slip, whichever rocks he holds', () => {
    let tried = 0;
    let slips = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      const begun = newWave(level[seed % level.length] as WaveProblem, seed * 31);
      // Each lane in its turn, and then another rock as well.
      const [first, second] = [seed, seed + 1 + (seed % (LANES - 1))].map(
        (lane) => begun.rocks[lane % LANES]?.id ?? 0,
      ) as [number, number];
      const one = touch(begun, first);
      for (const held of [one, touch(one, second)]) {
        if (held.outcome !== 'aiming') continue;
        tried++;
        slips += followed(held);
      }
    }
    expect(tried).toBeGreaterThanOrEqual(1000);
    expect(slips).toBe(0);
  });
});

/** Play a flight, choosing what to touch. */
function fly(blaster: Blaster, choose: (wave: Wave) => number, saved: unknown[] = []) {
  let now = blasterStep(blaster, { type: 'choose', pilot: 'grant' });
  for (let i = 0; now.stage === 'playing' && now.puzzle && i < 5000; i++) {
    if (now.puzzle.outcome === 'right') {
      now = blasterStep(now, { type: 'next' });
      continue;
    }
    const event = { type: 'touch', id: choose(now.puzzle) } as const;
    const at = `2026-12-24T10:00:00.${String(saved.length).padStart(5, '0')}Z`;
    const one = blasterTryAt(now, event, {
      id: at,
      at: '2026-12-24T10:00:00.000Z',
      hinted: false,
      ms: 1,
    });
    if (one) saved.push(one);
    now = blasterStep(now, event);
  }
  return now;
}
const careful = (wave: Wave) => {
  const left = answerIn(wave.rocks, wave.problem, goalOf(wave))?.find(
    ({ id }) => !wave.chain.includes(id),
  );
  if (!left) throw new Error('no answer');
  return left.id;
};
const open = (seed: number) => blasterStep(newVisit(seed), { type: 'visit' }) as Blaster;

test('a flight is three waves, and its record gives the same levels back', () => {
  const saved: unknown[] = [];
  const after = fly(open(5), careful, saved);
  expect(after).toMatchObject({ stage: 'shining', flights: 1 });
  expect(after.ladders.grant.level).toBe(ROUNDS);
  const tries = saved.map((one) => attemptSchema.parse(one));
  expect(tries).toHaveLength(ROUNDS * SHOTS);
  expect(tries.at(-1)?.finished).toBe('flight');
  expect(blasterProgressFrom(tries)).toEqual({ ladders: after.ladders, flights: 1 });
});

test('the record of a flight with slips gives the same levels back too', () => {
  for (let seed = 0; seed < 20; seed++) {
    const random = seededRandom(seed);
    const saved: unknown[] = [];
    const after = fly(
      open(seed),
      (wave) =>
        random() < 0.85 && wave.chain.length === 0
          ? careful(wave)
          : (wave.rocks[Math.floor(random() * LANES)]?.id ?? 0),
      saved,
    );
    const tries = saved.map((one) => attemptSchema.parse(one));
    expect(blasterProgressFrom(tries).ladders, `${seed}`).toEqual(after.ladders);
  }
});

test('touching anything at all does not climb', () => {
  let climbed = 0;
  let slips = 0;
  let shots = 0;
  for (let seed = 0; seed < 200; seed++) {
    const random = seededRandom(seed);
    const saved: { slips: number; cleared: boolean }[] = [];
    // Never the same rock twice in one chain, which is the best that a blind finger can do.
    const after = fly(
      open(seed),
      ({ rocks, chain }) => {
        const free = rocks.filter(({ id }) => !chain.includes(id));
        return free[Math.floor(random() * free.length)]?.id ?? 0;
      },
      saved,
    );
    if (after.ladders.grant.level > 0) climbed++;
    for (const { cleared, slips: made } of saved) if (cleared) slips += made;
    shots += ROUNDS * SHOTS;
  }
  console.info(
    `blind: ${(slips / shots).toFixed(1)} slips a shot, ${climbed} of 200 flights climb`,
  );
  expect(climbed / 200).toBeLessThan(0.05);
});

test('the sum beside the blaster always says what he has, and what is missing', () => {
  const { slots: _, ...any } = { ...ten, slots: 0 };
  expect(sumOf(any, [])).toBe('_');
  expect(sumOf(any, [7])).toBe('7 + _');
  expect(sumOf(any, [7, 3], 10)).toBe('7 + 3 = 10');
  expect(sumOf({ ...any, slots: 3 }, [7])).toBe('7 + _ + _');
  expect(sumOf({ ...any, slots: 2 }, [14, -6], 8)).toBe('14 - 6 = 8');
  expect(sumOf({ ...any, slots: 2 }, [-6])).toBe('-6 + _');
  expect(sumOf({ ...any, op: 'times' }, [3, 4], 12)).toBe('3 × 4 = 12');
});

test('the pitch and the ring are full at exactly the gold number', () => {
  expect(shareOf('add', 5, 10)).toBe(0.5);
  expect(shareOf('add', 10, 10)).toBe(1);
  expect(shareOf('times', 12, 12)).toBeCloseTo(1);
  expect(shareOf('times', 4, 16)).toBeCloseTo(0.5);
});

test('a longer sum is worth more', () => {
  const rock = { id: 1, n: 5, lane: 0 };
  expect(pointsFor({ rocks: [rock, rock], total: 10, goal: 10 })).toBe(200);
  expect(pointsFor({ rocks: [rock, rock, rock], total: 10, goal: 10 })).toBe(300);
});

test('totals', () => {
  expect(totalOf('add', [14, -6])).toBe(8);
  expect(totalOf('times', [2, 3, 4])).toBe(24);
});
