import { expect, test } from 'vitest';
import { Sharpness } from './sharpness';

const play = (sharpness: Sharpness, frames: number, seconds: (i: number) => number) => {
  for (let i = 0; i < frames; i++) sharpness.frame(seconds(i));
  return sharpness.now;
};

test('a device that keeps up stays as sharp as it began, but never sharper than its screen', () => {
  expect(play(new Sharpness(2), 2000, () => 1 / 60)).toBe(1.5);
  expect(play(new Sharpness(1), 2000, () => 1 / 60)).toBe(1);
  expect(play(new Sharpness(2), 2000, () => 1 / 120)).toBe(1.5);
});

test('one that is too slow gets fewer pixels, step by step, until it keeps up', () => {
  // Its time goes with the number of pixels: 25 ms at first, and 17 ms after one step.
  const sharpness = new Sharpness(2);
  expect(play(sharpness, 1000, () => 0.011 * sharpness.now ** 2)).toBe(1.25);
  expect(sharpness).toMatchObject({ glow: true, far: true });
  expect(play(new Sharpness(2), 1000, () => 0.05)).toBe(1);
});

test('when fewer pixels are not enough, the glow goes, and then what is far away', () => {
  const sharpness = new Sharpness(2);
  const seen: string[] = [];
  for (let i = 0; i < 400; i++) {
    sharpness.frame(0.03);
    const { now, glow, far } = sharpness;
    const state = `${now} ${glow} ${far}`;
    if (seen.at(-1) !== state) seen.push(state);
  }
  expect(seen).toEqual([
    '1.5 true true',
    '1.25 true true',
    '1 true true',
    '1 false true',
    '1 false false',
  ]);
  // A slow picture is still one that can be played.
  expect(sharpness.hopeless).toBe(false);
});

test('without a graphics chip it is as light as it can be at once, and then says so', () => {
  const sharpness = new Sharpness(2);
  play(sharpness, 5, () => 2.5);
  expect(sharpness).toMatchObject({ now: 1, glow: false, far: false, hopeless: false });
  play(sharpness, 5, () => 2.5);
  expect(sharpness.hopeless).toBe(true);
});

test('a few long pictures, as when something is loaded, change nothing', () => {
  expect(play(new Sharpness(2), 2000, (i) => (i % 5 === 0 ? 0.1 : 1 / 60))).toBe(1.5);
});
