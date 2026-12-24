import { expect, test } from 'vitest';
import { advance } from '../physics/gravity';
import { bodyNames, gmOf, radiusOf, realStart, solarSystem } from './solarSystem';

/**
 * A separate Python calculation of the same physics is this far from NASA after ten years, as
 * seen from the Sun, or from Earth for the Moon. What is left is mostly the asteroids.
 * With Newton's gravity alone Mercury is 1,703 km off after ten years, and the Moon 237 km.
 * The Moon's own shape, and the tides, are left out. The two calculations agree to 4 metres on
 * where that puts the Moon: 5.41 km off after ten years.
 */
test.each([
  [0, 1],
  [1, 12],
  [2, 28],
])('after 1, 5 and 10 years everything is where NASA says: check %i', (k, most) => {
  const day = 24 * 60 * 60;
  const { position } = advance(realStart(), (solarSystem.laterDays[k] ?? 0) * day);
  const off = (i: number, j: number) =>
    Math.hypot(
      ...[0, 1, 2].map((axis) => {
        const nasa = (n: number) => solarSystem.bodies[n]?.later[k]?.[axis] ?? Number.NaN;
        const ours = (n: number) => (position[3 * n + axis] ?? 0) / 1e5;
        return ours(i) - ours(j) - (nasa(i) - nasa(j));
      }),
    );
  const missed = Object.fromEntries(
    bodyNames.map((name, i) => [name, off(i, name === 'Moon' ? bodyNames.indexOf('Earth') : 0)]),
  );
  for (const name of bodyNames) expect(missed[name], name).toBeLessThan(most);
  // These feel relativity and the bulges most.
  expect(missed.Mercury).toBeLessThan(0.3);
  expect(missed.Venus).toBeLessThan(0.5);
  expect(missed.Moon).toBeLessThan(6);
});

/**
 * NASA's densities, in g/cm³, from the same pages as the radii. G is CODATA's, in CGS. Pluto's
 * mass here includes its moon Charon, 106.1 km³/s² by https://ssd.jpl.nasa.gov/sats/phys_par/
 */
test.each([
  ['Sun', 1.408],
  ['Mercury', 5.4289],
  ['Venus', 5.243],
  ['Earth', 5.5134],
  ['Moon', 3.344],
  ['Mars', 3.934],
  ['Jupiter', 1.3262],
  ['Saturn', 0.6871],
  ['Uranus', 1.27],
  ['Neptune', 1.638],
  ['Pluto', 1.853],
])('the mass and radius of %s give the density NASA lists', (name, density) => {
  const gm = gmOf(name) - (name === 'Pluto' ? 106.1e15 : 0);
  const made = gm / 6.6743e-8 / ((4 / 3) * Math.PI * radiusOf(name) ** 3);
  expect(Math.abs(made / density - 1), `${made}`).toBeLessThan(0.005);
});

test('every body has a radius', () => {
  for (const name of bodyNames) expect(radiusOf(name), name).toBeGreaterThan(1e8);
});
