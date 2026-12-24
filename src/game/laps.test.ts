import { expect, test } from 'vitest';
import { lapsLevels } from '../content/rhythmLevels';
import { type Attempt, attemptSchema } from '../learning/attempt';
import { bellProgressFrom } from './bells';
import {
  beatAt,
  flightSeconds,
  lapsProgressFrom,
  lapsTryAt,
  ringing,
  secondsAt,
  turnsBy,
  type Worlds,
  type WorldsEvent,
  worldsStep,
} from './laps';
import { pilots, ROUNDS } from './mission';
import { progressFrom } from './progress';
import { seededRandom } from './random';
import { meetingBeat, newLaps } from './rhythm';
import { litOf, newVisit } from './visit';

const steps = (worlds: Worlds, ...events: WorldsEvent[]) => events.reduce(worldsStep, worlds);
/** Give every world the laps it needs, and send them round. */
const solve = (worlds: Worlds) => {
  const { puzzle } = worlds;
  if (!puzzle) throw new Error('nothing to solve');
  const goal = meetingBeat(puzzle.problem);
  const laps = puzzle.problem.every.flatMap((every, world) =>
    Array.from({ length: goal / every }, () => ({ type: 'lap', world }) as const),
  );
  return steps(worlds, ...laps, { type: 'send' });
};
const start = steps(newVisit(3), { type: 'visit' }, { type: 'choose', pilot: 'grant' });

test('three answers finish a flight, and climb three levels', () => {
  let worlds = start;
  for (let round = 0; round < ROUNDS; round++) {
    expect(worlds).toMatchObject({ stage: 'playing', round });
    worlds = steps(solve(worlds), { type: 'next' });
  }
  expect(worlds).toMatchObject({ stage: 'shining', flights: 1, pilot: null });
  expect(litOf(worlds)).toBe(1);
  expect(worlds.ladders.grant.level).toBe(3);
  expect(worlds.ladders.hayes.level).toBe(0);
});

test('Hayes begins with hops, and comes to what Grant begins with', () => {
  const hayes = lapsLevels.hayes.length - lapsLevels.grant.length;
  expect(lapsLevels.hayes.slice(hayes)).toEqual(lapsLevels.grant);
  const first = steps(newVisit(3), { type: 'visit' }, { type: 'choose', pilot: 'hayes' }).puzzle;
  expect(first?.problem.hops).toBe(true);
  // Two or three hops, on a line that he can see.
  for (const problem of lapsLevels.hayes[0] ?? []) {
    const { shown, every } = problem;
    expect([shown, every.length]).toEqual([true, 1]);
    expect(meetingBeat(problem) / (every[0] ?? 1)).toBeLessThanOrEqual(3);
  }
  expect(start.puzzle?.problem.hops).toBeUndefined();
});

test('closing the game at any moment loses no level and no finished flight', () => {
  const levels = new Set<number>();
  for (let seed = 0; seed < 40; seed++) {
    const random = seededRandom(seed);
    const saved: Attempt[] = [];
    let worlds = worldsStep(newVisit(seed), { type: 'visit' });
    for (let turn = 0; turn < 400; turn++) {
      const { puzzle, stage } = worlds;
      const pilot = pilots[Math.floor(random() * 2)] ?? 'grant';
      let event: WorldsEvent = { type: 'choose', pilot };
      if (stage === 'away') event = { type: 'visit' };
      else if (stage === 'playing' && puzzle?.outcome === 'right') event = { type: 'next' };
      else if (stage === 'playing' && puzzle) {
        const goal = meetingBeat(puzzle.problem);
        const wrong = puzzle.problem.every.findIndex(
          (every, world) => every * (puzzle.laps[world] ?? 0) !== goal,
        );
        const over = (puzzle.problem.every[wrong] ?? 0) * (puzzle.laps[wrong] ?? 0) > goal;
        event = wrong < 0 ? { type: 'send' } : { type: over ? 'takeBack' : 'lap', world: wrong };
        if (random() < 0.04) event = { type: 'send' };
        if (random() < 0.04) event = { type: 'lap', world: 0 };
        if (random() < 0.005) event = { type: 'leave' };
      }
      if (event.type === 'send') {
        const n = saved.length;
        const at = new Date(Date.UTC(2026, 11, 25) + n * 1000).toISOString();
        const attempt = lapsTryAt(worlds, { id: `${at}-${n}`, at, hinted: false, ms: 900 });
        // What is stored must be readable again.
        if (attempt) saved.push(attemptSchema.parse(JSON.parse(JSON.stringify(attempt))));
      }
      worlds = worldsStep(worlds, event);
      levels.add(worlds.ladders.grant.level);
      const { ladders, flights } = lapsProgressFrom(saved);
      expect(ladders).toEqual(worlds.ladders);
      const finishing =
        worlds.stage === 'playing' &&
        worlds.puzzle?.outcome === 'right' &&
        worlds.round === ROUNDS - 1;
      expect(flights).toBe(worlds.flights + (finishing ? 1 : 0));
    }
    // The other games read the same list, and take nothing from it.
    expect(progressFrom(saved)).toEqual(progressFrom([]));
    expect(bellProgressFrom(saved)).toEqual(bellProgressFrom([]));
  }
  expect(levels.size).toBe(lapsLevels.grant.length);
});

test('sending them round while one stands still is not saved as a try', () => {
  const seen = { id: 'a', at: '2026-12-25T00:00:00.000Z', hinted: false, ms: 1 };
  expect(lapsTryAt(start, seen)).toBeUndefined();
  expect(lapsTryAt(newVisit(1), seen)).toBeUndefined();
});

test('the worlds keep time: each is back at the line exactly when its bell rings', () => {
  const laps = { ...newLaps({ every: [2, 3], shown: true }), laps: [3, 1] };
  expect(ringing(laps)).toEqual([
    { world: 0, beat: 2 },
    { world: 0, beat: 4 },
    { world: 0, beat: 6 },
    { world: 1, beat: 3 },
  ]);
  for (const { world, beat } of ringing(laps)) {
    expect(turnsBy(laps, world, beatAt(secondsAt(beat))) % 1).toBeCloseTo(0);
  }
  // The second world stops after its lap, and waits at the line.
  expect(turnsBy(laps, 1, 5)).toBe(1);
  expect(flightSeconds(laps)).toBeGreaterThan(secondsAt(6));
  expect(beatAt(0)).toBe(0);
});
