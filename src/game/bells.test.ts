import { expect, test } from 'vitest';
import { ringLevels } from '../content/rhythmLevels';
import { type Attempt, attemptSchema } from '../learning/attempt';
import {
  type Bells,
  type BellsEvent,
  bellProgressFrom,
  bellsStep,
  bellTryAt,
  lapSeconds,
  ringsAt,
} from './bells';
import { pilots, ROUNDS } from './mission';
import { progressFrom } from './progress';
import { seededRandom } from './random';
import { bellFor } from './rhythm';
import { litOf, newVisit } from './visit';

const steps = (bells: Bells, ...events: BellsEvent[]) => events.reduce(bellsStep, bells);
/** Hang the right bell in every empty place, and send Io round. */
const solve = (bells: Bells) => {
  const { puzzle: ring } = bells;
  if (!ring) throw new Error('no ring to solve');
  const hang = ring.problem.empty.map(
    (place) => ({ type: 'hang', bell: bellFor(ring.problem, place) }) as const,
  );
  return steps(bells, ...hang, { type: 'send' });
};
const start = steps(newVisit(3), { type: 'visit' }, { type: 'choose', pilot: 'hayes' });

test('three whole rings light the northern lights, a step at a time', () => {
  let bells = start;
  const seen = [litOf(bells)];
  for (let round = 0; round < ROUNDS; round++) {
    expect(bells).toMatchObject({ stage: 'playing', round });
    bells = solve(bells);
    seen.push(litOf(bells));
    bells = steps(bells, { type: 'next' });
    expect(litOf(bells)).toBe(seen.at(-1));
  }
  expect(seen).toEqual([0, 1 / 3, 2 / 3, 1]);
  expect(bells).toMatchObject({ stage: 'shining', flights: 1, pilot: null });
  // Then either brother can fly.
  expect(steps(bells, { type: 'choose', pilot: 'grant' })).toMatchObject({ stage: 'playing' });
});

test('three right first tries climb three levels, and no ring comes twice running', () => {
  for (let seed = 0; seed < 50; seed++) {
    let bells = steps(newVisit(seed), { type: 'visit' }, { type: 'choose', pilot: 'grant' });
    // At one level only, so the same ring could come again.
    bells = {
      ...bells,
      ladders: { ...bells.ladders, grant: { level: 5, recent: [], finding: false } },
    };
    const first = solve(bells);
    const second = steps(first, { type: 'next' });
    expect(second.puzzle?.problem).not.toBe(first.puzzle?.problem);
  }
  let bells = start;
  for (let round = 0; round < ROUNDS; round++) bells = steps(solve(bells), { type: 'next' });
  expect(bells.ladders.hayes.level).toBe(3);
  expect(bells.ladders.grant.level).toBe(0);
});

test('he can leave at any time, and the star he left is not touched', () => {
  expect(steps(start, { type: 'leave' })).toMatchObject({
    stage: 'away',
    puzzle: null,
    pilot: null,
  });
  // Nothing happens at Jupiter while nobody is there.
  const away = newVisit(1);
  for (const event of [
    { type: 'choose', pilot: 'hayes' },
    { type: 'send' },
    { type: 'hang', bell: 0 },
    { type: 'next' },
  ] as const) {
    expect(bellsStep(away, event)).toEqual(away);
  }
});

test('closing the game at any moment loses no level and no finished flight', () => {
  const levels = new Set<number>();
  for (let seed = 0; seed < 40; seed++) {
    const random = seededRandom(seed);
    const pick = <T>(from: readonly T[]) => from[Math.floor(random() * from.length)] as T;
    const saved: Attempt[] = [];
    let bells = bellsStep(newVisit(seed), { type: 'visit' });
    for (let turn = 0; turn < 300; turn++) {
      const { puzzle: ring, stage } = bells;
      let event: BellsEvent = { type: 'choose', pilot: pick(pilots) };
      if (stage === 'away') event = { type: 'visit' };
      else if (stage === 'playing' && ring?.outcome === 'right') event = { type: 'next' };
      else if (stage === 'playing' && ring) {
        const next = ring.problem.empty[ring.hung.indexOf(null)];
        const right = next === undefined ? 0 : bellFor(ring.problem, next);
        event = { type: 'hang', bell: random() < 0.95 ? right : pick(ring.problem.bells) };
        if (next === undefined || random() < 0.05) event = { type: 'send' };
        if (random() < 0.01) event = { type: 'leave' };
      }
      if (event.type === 'send') {
        const n = saved.length;
        const at = new Date(Date.UTC(2026, 11, 25) + n * 1000).toISOString();
        const attempt = bellTryAt(bells, { id: `${at}-${n}`, at, hinted: false, ms: 900 });
        // What is stored must be readable again.
        if (attempt) saved.push(attemptSchema.parse(JSON.parse(JSON.stringify(attempt))));
      }
      bells = bellsStep(bells, event);
      levels.add(bells.ladders.hayes.level);
      const { ladders, flights } = bellProgressFrom(saved);
      expect(ladders).toEqual(bells.ladders);
      // The flight counts from its last lap, even if the game closes before the lights are seen.
      const finishing =
        bells.stage === 'playing' &&
        bells.puzzle?.outcome === 'right' &&
        bells.round === ROUNDS - 1;
      expect(flights).toBe(bells.flights + (finishing ? 1 : 0));
    }
    // Star Forge reads the same list, and takes nothing from the bells.
    expect(progressFrom(saved)).toEqual(progressFrom([]));
  }
  expect(levels.size).toBe(ringLevels.length);
});

test('sending Io round to listen is not saved as a try', () => {
  const seen = { id: 'a', at: '2026-12-25T00:00:00.000Z', hinted: false, ms: 1 };
  expect(bellTryAt(start, seen)).toBeUndefined();
  expect(bellTryAt(newVisit(1), seen)).toBeUndefined();
});

test('Io comes to the bells evenly, and rests only after the last', () => {
  expect(ringsAt(3) - ringsAt(2)).toBeCloseTo(ringsAt(1) - ringsAt(0));
  expect(ringsAt(0)).toBeGreaterThan(0);
  expect(lapSeconds(8)).toBeGreaterThan(ringsAt(7));
});
