import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { farStars, readFaint } from './farStars';
import { figure, orion, sky } from './orion';

const faint = readFaint(
  new Uint8Array(readFileSync(new URL('./orionFaint.bin', import.meta.url))).buffer,
);

test('the seven stars are in the catalogue, where Orion has them', () => {
  expect(orion).toHaveLength(7);
  const star = (name: string): Star => {
    const found = sky.get(orion.find((one) => one.name === name)?.hr ?? 0);
    if (!found) throw new Error(`${name} is not in the catalogue`);
    return found;
  };
  const [betelgeuse, rigel, bellatrix, saiph] = [
    star('Betelgeuse'),
    star('Rigel'),
    star('Bellatrix'),
    star('Saiph'),
  ];
  const [mintaka, alnilam, alnitak] = [star('Mintaka'), star('Alnilam'), star('Alnitak')];
  // Facing him from the northern hemisphere: his shoulders are up, and east is on the left.
  expect(betelgeuse.x).toBeLessThan(bellatrix.x);
  expect(saiph.x).toBeLessThan(rigel.x);
  expect(Math.min(betelgeuse.y, bellatrix.y)).toBeGreaterThan(mintaka.y);
  expect(Math.max(rigel.y, saiph.y)).toBeLessThan(alnitak.y);
  // The belt is nearly straight and evenly spaced, a little over a degree between neighbours.
  const apart = (a: Star, b: Star) => Math.hypot(a.x - b.x, a.y - b.y);
  expect(apart(mintaka, alnilam)).toBeCloseTo(1.39, 1);
  expect(apart(alnilam, alnitak)).toBeCloseTo(1.36, 1);
  expect(apart(mintaka, alnitak)).toBeGreaterThan(2.7);
  // They are the seven brightest in Orion, so the atlas shows what a child will notice outside.
  for (const { hr } of orion) expect(sky.get(hr)?.magnitude).toBeLessThan(2.3);
});

type Star = { x: number; y: number };

test('every line of the figure joins two stars of the catalogue', () => {
  for (const [from, to] of figure.flat()) {
    expect(sky.has(from), `HR ${from}`).toBe(true);
    expect(sky.has(to), `HR ${to}`).toBe(true);
    expect(from).not.toBe(to);
  }
});

test('the sky behind them is real, down to stars too faint to see without a telescope', () => {
  const far = farStars(faint);
  expect(far.length).toBeGreaterThan(7000);
  for (const { hr } of orion) expect(far).not.toContain(sky.get(hr));
  // The Milky Way runs down the east side, on the left, so there are more stars there.
  const between = (from: number, to: number) =>
    far.filter(({ x, y }) => x >= from && x < to && Math.abs(y) < 15).length;
  expect(between(-25, -10)).toBeGreaterThan(1.5 * between(10, 25));
});

test('each star is as hot as its spectral type allows', () => {
  // Betelgeuse is the only cool one. The others are types O and B, hotter than 10,000 K.
  expect(orion.map(({ temperature }) => temperature > 10_000)).toEqual([
    false,
    ...Array(6).fill(true),
  ]);
});
