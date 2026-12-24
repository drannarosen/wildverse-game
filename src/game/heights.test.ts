import { expect, test } from 'vitest';
import { heightLevels } from '../content/marsLevels';
import { type Attempt, attemptSchema } from '../learning/attempt';
import { bellProgressFrom } from './bells';
import {
  type Climb,
  climbOf,
  flightSeconds,
  type HeightProblem,
  heightProgressFrom,
  heightsStep,
  heightTryAt,
  hopsOf,
  type Mars,
  type MarsEvent,
  marsStep,
  newClimb,
  ringing,
  shipAt,
  showsRuler,
} from './heights';
import { lapsProgressFrom } from './laps';
import { pilots, ROUNDS } from './mission';
import { progressFrom } from './progress';
import { seededRandom } from './random';
import { newVisit } from './visit';

const steps = (mars: Mars, ...events: MarsEvent[]) => events.reduce(marsStep, mars);
const start = steps(newVisit(3), { type: 'visit' }, { type: 'choose', pilot: 'grant' });
/** The arrows for this climb, by tens where there are any. */
const arrows = ({ place }: HeightProblem, climb: number): MarsEvent[] => {
  const way = Math.sign(climb) as 1 | -1;
  const tens = place === 'olympus' ? Math.floor(Math.abs(climb) / 10) : 0;
  return [
    ...Array(tens).fill({ type: 'climb', by: 10 * way }),
    ...Array(Math.abs(climb) - 10 * tens).fill({ type: 'climb', by: way }),
  ];
};
const solve = (mars: Mars) => {
  if (!mars.puzzle) throw new Error('nothing to solve');
  const { problem } = mars.puzzle;
  return steps(mars, ...arrows(problem, problem.to - problem.from), { type: 'send' });
};
const set = (problem: Partial<HeightProblem>, tens: number, ones: number): Climb => ({
  ...newClimb({ place: 'olympus', from: 5, to: 12, shown: true, ...problem }),
  tens,
  ones,
});
const sent = (climb: Climb) => heightsStep(climb, { type: 'send' });

test('three landings finish a flight, and climb three levels', () => {
  let mars = start;
  for (let round = 0; round < ROUNDS; round++) {
    expect(mars).toMatchObject({ stage: 'playing', round });
    mars = steps(solve(mars), { type: 'next' });
  }
  expect(mars).toMatchObject({ stage: 'shining', flights: 1, pilot: null });
  expect(mars.ladders.grant.level).toBe(3);
  expect(mars.ladders.hayes.level).toBe(0);
});

test('an arrow the other way takes back, and the ship stays on its ruler', () => {
  const press = (climb: Climb, ...by: (1 | -1 | 10 | -10)[]) =>
    by.reduce((now, one) => heightsStep(now, { type: 'climb', by: one }), climb);
  const from5 = newClimb({ place: 'olympus', from: 5, to: 12, shown: true });
  expect(climbOf(press(from5, 1, 1, -1))).toBe(1);
  // Ten up and three down is seven up, and he may think of it so.
  expect(press(from5, 10, -1, -1, -1)).toMatchObject({ tens: 1, ones: -3 });
  expect(sent(press(from5, 10, -1, -1, -1)).outcome).toBe('right');
  // Not below the ruler, nor above it.
  expect(climbOf(press(from5, -10))).toBe(0);
  expect(climbOf(press(from5, 10, 10))).toBe(10);
  expect(climbOf(press(from5, -1, -1, -1, -1, -1, -1))).toBe(-5);
  // Ten at a time only where there is room for it.
  expect(climbOf(press(newClimb({ place: 'hellas', from: -8, to: 2, shown: true }), 10))).toBe(0);
});

test('he hears whether it was too high or too low, and nothing moves without an arrow', () => {
  expect(sent(set({}, 0, 0))).toMatchObject({ outcome: 'still', misses: 0 });
  expect(sent(set({}, 0, 6))).toMatchObject({ outcome: 'low', misses: 1 });
  expect(sent(set({}, 0, 8))).toMatchObject({ outcome: 'high', misses: 1 });
  expect(sent(set({ from: 2, to: -4, place: 'hellas' }, 0, -6)).outcome).toBe('right');
  // His setting stays, so that he can mend it.
  expect(heightsStep(sent(set({}, 0, 6)), { type: 'climb', by: 1 })).toMatchObject({
    ones: 7,
    outcome: 'choosing',
  });
  const hidden = set({ shown: false }, 0, 1);
  expect(showsRuler(hidden)).toBe(false);
  expect(showsRuler(sent(hidden))).toBe(true);
  expect(showsRuler({ ...hidden, misses: 2 })).toBe(true);
});

/** Look at every moment of a flight. */
const path = (climb: Climb) => {
  const seconds = flightSeconds(climb);
  return Array.from({ length: 201 }, (_, i) => shipAt(climb, (i / 200) * seconds));
};

test('the ship never flies through the ground, whatever he sets', () => {
  // Between two flags the ground is never higher than the higher of them.
  for (const [from, to] of [
    [5, 12],
    [12, 5],
  ] as const) {
    for (let tens = -2; tens <= 2; tens++) {
      for (let ones = -9; ones <= 9; ones++) {
        const net = 10 * tens + ones;
        if (net === 0 || from + net < 0 || from + net > 23) continue;
        const climb = set({ from, to }, tens, ones);
        const name = `${from} to ${to} by ${tens} tens and ${ones}`;
        const all = path(climb);
        for (const { over, height, near } of all) {
          if (over === 0) expect(height, name).toBeGreaterThanOrEqual(from - 1e-9);
          else if (over === 1) expect(height, name).toBeGreaterThanOrEqual(near - 1e-9);
          else expect(height, name).toBeGreaterThanOrEqual(Math.max(from, near) - 1e-9);
        }
        const last = all.at(-1);
        if (from + net === to) expect(last, name).toMatchObject({ over: 1, near: to, height: to });
        // Too low, and it stands against the mountain or on the ground. Too high, and it hangs.
        if (from + net > to) {
          expect(last?.height, name).toBeCloseTo(from + net);
          expect(last?.near, name).toBe(to);
        }
        if (from + net < to) expect(last?.height, name).toBeCloseTo(last?.near ?? Number.NaN);
      }
    }
  }
});

test('it sings each hop as it makes it, higher when it is higher', () => {
  const climb = set({}, 1, -3);
  expect(hopsOf(climb)).toEqual([10, -1, -1, -1]);
  // Upward first, so that it never dips into the ground.
  expect(hopsOf(set({ from: 15, to: 8 }, -1, 3))).toEqual([1, 1, 1, -10]);
  const bells = ringing(climb);
  expect(bells.map(({ height }) => height)).toEqual([15, 14, 13, 12]);
  for (const { at, height } of bells) expect(shipAt(climb, at).height).toBeCloseTo(height);
  expect(flightSeconds(climb)).toBeGreaterThan(bells.at(-1)?.at ?? 99);
  // It is silent after it has met the ground.
  expect(ringing(set({ from: 8, to: 6 }, 0, -5)).map(({ height }) => height)).toEqual([7, 6]);
});

test('closing the game at any moment loses no level and no finished flight', () => {
  const levels = new Set<number>();
  for (let seed = 0; seed < 40; seed++) {
    const random = seededRandom(seed);
    const saved: Attempt[] = [];
    let mars = marsStep(newVisit(seed), { type: 'visit' });
    for (let turn = 0; turn < 300; turn++) {
      const { puzzle, stage } = mars;
      const pilot = pilots[Math.floor(random() * 2)] ?? 'grant';
      let event: MarsEvent = { type: 'choose', pilot };
      if (stage === 'away') event = { type: 'visit' };
      else if (stage === 'playing' && puzzle?.outcome === 'right') event = { type: 'next' };
      else if (stage === 'playing' && puzzle) {
        const off = puzzle.problem.to - puzzle.problem.from - climbOf(puzzle);
        event = off === 0 ? { type: 'send' } : { type: 'climb', by: off > 0 ? 1 : -1 };
        if (random() < 0.03) event = { type: 'send' };
        if (random() < 0.03) event = { type: 'climb', by: 10 };
        if (random() < 0.005) event = { type: 'leave' };
      }
      if (event.type === 'send') {
        const n = saved.length;
        const at = new Date(Date.UTC(2026, 11, 25) + n * 1000).toISOString();
        const attempt = heightTryAt(mars, { id: `${at}-${n}`, at, hinted: false, ms: 900 });
        // What is stored must be readable again.
        if (attempt) saved.push(attemptSchema.parse(JSON.parse(JSON.stringify(attempt))));
      }
      mars = marsStep(mars, event);
      levels.add(mars.ladders.grant.level);
      const { ladders, flights } = heightProgressFrom(saved);
      expect(ladders).toEqual(mars.ladders);
      const finishing =
        mars.stage === 'playing' && mars.puzzle?.outcome === 'right' && mars.round === ROUNDS - 1;
      expect(flights).toBe(mars.flights + (finishing ? 1 : 0));
    }
    // The other games read the same list, and take nothing from it.
    expect(progressFrom(saved)).toEqual(progressFrom([]));
    expect(bellProgressFrom(saved)).toEqual(bellProgressFrom([]));
    expect(lapsProgressFrom(saved)).toEqual(lapsProgressFrom([]));
  }
  expect(levels.size).toBe(heightLevels.grant.length);
});

test('touching the ship before any arrow is not saved as a try', () => {
  const seen = { id: 'a', at: '2026-12-25T00:00:00.000Z', hinted: false, ms: 1 };
  expect(heightTryAt(start, seen)).toBeUndefined();
  expect(heightTryAt(newVisit(1), seen)).toBeUndefined();
});
