import { expect, test } from 'vitest';
import { Pace } from './pace';

const heard = (seconds: (i: number) => number, frames: number) => {
  const pace = new Pace();
  return Array.from({ length: frames }, (_, i) => pace.frame(seconds(i))).flatMap((one, i) =>
    one === null ? [] : [[i + 1, one]],
  );
};

test('it tells the pace after sixty pictures, whatever a few of them took', () => {
  expect(heard(() => 1 / 60, 120)).toEqual([
    [60, 1 / 60],
    [120, 1 / 60],
  ]);
  expect(heard((i) => (i % 5 === 0 ? 0.1 : 1 / 60), 60)).toEqual([[60, 1 / 60]]);
});

test('with very slow pictures it does not wait for sixty', () => {
  expect(heard(() => 0.5, 6)).toEqual([[6, 0.5]]);
  expect(heard(() => 2.5, 5)).toEqual([[5, 2.5]]);
});

test('coming back after an hour in another app is no slow picture', () => {
  expect(heard((i) => (i === 3 ? 3600 : 1 / 60), 5)).toEqual([[5, 1 / 60]]);
});
