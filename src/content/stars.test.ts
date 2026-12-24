import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readTables, realSky } from '../physics/realSky';
import { readFaint } from './farStars';
import { orion, sky } from './orion';
import { readStars, type Star } from './stars';

const stars = readStars(
  new Uint8Array(readFileSync(new URL('./stars.bin', import.meta.url))).buffer,
);
const RADIANS = Math.PI / 180;

/** The angle between two directions, in degrees. */
const apart = (a: Star['way'], b: Star['way']) =>
  (2 * Math.asin(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2)) / RADIANS;
/** Undo the flat map of the atlas, whose middle is at right ascension 83.8 on the equator. */
const fromMap = (x: number, y: number): Star['way'] => {
  const [east, north, middle] = [-x * RADIANS, y * RADIANS, 83.8 * RADIANS];
  const long = Math.hypot(1, east, north);
  return [
    (Math.cos(middle) - east * Math.sin(middle)) / long,
    (Math.sin(middle) + east * Math.cos(middle)) / long,
    north / long,
  ];
};
const nearest = (way: Star['way']) =>
  stars.reduce((best, star) => (apart(star.way, way) < apart(best.way, way) ? star : best));

test('it is the whole sky, as deep as an eye can see', () => {
  expect(stars.length).toBeGreaterThan(8300);
  for (const { way, magnitude } of stars) {
    expect(Math.hypot(...way)).toBeCloseTo(1, 9);
    expect(magnitude).toBeLessThanOrEqual(6.5);
  }
  // No part is empty: of the eight corners of space, each has hundreds.
  const corners = new Map<string, number>();
  for (const { way } of stars) {
    const corner = way.map((x) => (x > 0 ? '+' : '-')).join('');
    corners.set(corner, (corners.get(corner) ?? 0) + 1);
  }
  expect(corners.size).toBe(8);
  expect(Math.min(...corners.values())).toBeGreaterThan(700);
});

test('Orion is where the atlas has him', () => {
  for (const { hr } of orion) {
    const known = sky.get(hr);
    if (!known) throw new Error(`HR ${hr} is not in the atlas`);
    const found = nearest(fromMap(known.x, known.y));
    expect(apart(found.way, fromMap(known.x, known.y))).toBeLessThan(0.02);
    expect(found.magnitude).toBeCloseTo(known.magnitude, 2);
  }
});

// Gaia is another telescope, 30 years later, so this is a check from outside the catalogue.
test('the stars around Orion are where Gaia sees them, and as bright', () => {
  const seen = readFaint(
    new Uint8Array(readFileSync(new URL('./orionFaint.bin', import.meta.url))).buffer,
  ).filter(({ magnitude }) => magnitude > 5.6 && magnitude < 6.3);
  expect(seen.length).toBeGreaterThan(300);
  const off = seen.map(({ x, y, magnitude }) => {
    const star = nearest(fromMap(x, y));
    return { far: apart(star.way, fromMap(x, y)), fainter: Math.abs(star.magnitude - magnitude) };
  });
  const same = off.filter(({ far, fainter }) => far < 0.02 && fainter < 0.15);
  expect(same.length / seen.length).toBeGreaterThan(0.9);
});

// If the stars were turned wrongly against Earth, the Sun would miss it, or pass on another day.
test('the Sun passes the star Regulus each August, as near as its path lies to it', () => {
  const tables = readTables(
    new Uint8Array(readFileSync(new URL('./ephemeris.bin', import.meta.url))).buffer,
  );
  const [long, lat, tilt] = [152.093 * RADIANS, 11.967 * RADIANS, 23.4393 * RADIANS];
  const fromPath =
    Math.asin(Math.sin(lat) * Math.cos(tilt) - Math.cos(lat) * Math.sin(tilt) * Math.sin(long)) /
    RADIANS;
  const { way } = nearest([
    Math.cos(lat) * Math.cos(long),
    Math.cos(lat) * Math.sin(long),
    Math.sin(lat),
  ]);
  let [least, when] = [180, 0];
  for (let hour = 0; hour < 365 * 24; hour++) {
    const unix = Date.parse('2027-01-01T00:00:00Z') / 1000 + hour * 3600;
    const { sun, stars: turn } = realSky(unix, tables);
    const length = Math.hypot(...sun);
    const star = turn.map((row) => row[0] * way[0] + row[1] * way[1] + row[2] * way[2]);
    const between = apart(star as Star['way'], sun.map((x) => x / length) as Star['way']);
    if (between < least) [least, when] = [between, unix];
  }
  expect(least).toBeCloseTo(fromPath, 1);
  expect(new Date(when * 1000).toISOString()).toMatch(/^2027-08-2[23]/);
});
