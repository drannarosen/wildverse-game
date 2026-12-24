import { expect, test } from 'vitest';
import { seededRandom } from './random';

const take = (seed: number, n: number) => Array.from({ length: n }, seededRandom(seed));

test('the same seed repeats and a different seed does not', () => {
  expect(take(7, 20)).toEqual(take(7, 20));
  expect(take(7, 20)).not.toEqual(take(8, 20));
});

test('values stay in [0, 1) and average near one half', () => {
  const values = take(1, 10_000);
  expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...values)).toBeLessThan(1);
  // A uniform mean has standard error 1/sqrt(12 n) = 0.0029 here; allow five of them.
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  expect(Math.abs(mean - 0.5)).toBeLessThan(0.0145);
});
