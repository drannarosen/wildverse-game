import { describe, expect, test } from 'vitest';
import { solarSystem } from '../content/solarSystem';
import { newSandbox } from '../game/sandbox';
import { tall, wide } from './layout';
import {
  daysPerSecond,
  drawnSize,
  nearSun,
  placesOf,
  reachDays,
  scaleOf,
  speedOf,
  toPlane,
  toScreen,
  views,
} from './space';

describe.each([
  ['on its side', wide],
  ['upright', tall],
])('%s', (_, { space }) => {
  test('a touch and what is drawn under it are the same place', () => {
    for (let view = 0; view < views.length; view++) {
      const scale = scaleOf(space, view);
      const spot = { x: 0.31, y: -0.12 };
      const place = toPlane(space, scale, spot);
      const drawn = toScreen(space, scale, { ...place, z: 0 });
      expect(drawn.x).toBeCloseTo(spot.x);
      expect(drawn.y).toBeCloseTo(spot.y);
    }
  });

  test('from north of the planets, they go around counter-clockwise, and the near side is in front', () => {
    const at = (x: number, y: number) => toScreen(space, 0.3, { x, y, z: 0 });
    expect(at(1, 0).x).toBeGreaterThan(space.middle.x);
    expect(at(0, 1).y).toBeGreaterThan(space.middle.y);
    expect(at(0, -1).z).toBeGreaterThan(0);
    // However far off something is, it never comes nearer than the camera, which is 1.3 away.
    expect(at(0, -500).z).toBeLessThan(0.6);
  });

  test('each view holds the orbits it is for', () => {
    for (const [view, name] of [
      [0, 'Mars'],
      [1, 'Saturn'],
      [2, 'Neptune'],
    ] as const) {
      const [x = 0, y = 0, z = 0] =
        solarSystem.bodies.find((body) => body.name === name)?.position ?? [];
      const far = Math.hypot(x, y, z) / 1.495978707e8;
      expect(far * scaleOf(space, view), name).toBeLessThan(space.across + 0.001);
      expect(far * scaleOf(space, view), name).toBeGreaterThan(space.across * 0.85);
    }
  });
});

test('every view looks alike, because time and speed are scaled as Kepler found', () => {
  // The lap of a planet at the edge of each view takes the same number of seconds.
  const laps = views.map(({ reach }, view) => {
    const days = 365.25 * reach ** 1.5;
    return days / daysPerSecond(scaleOf(wide.space, view));
  });
  for (const seconds of laps) expect(seconds).toBeCloseTo(laps[0] ?? 0);
  expect(laps[0]).toBeGreaterThan(30);
  expect(laps[0]).toBeLessThan(50);
  // The arrow that sends a world around in a circle is as long in each view, at the same spot.
  const arrows = views.map((_, view) => {
    const scale = scaleOf(wide.space, view);
    const far = 0.29 / scale;
    return ((2 * Math.PI) / 365.25 / Math.sqrt(far)) * reachDays(scale) * scale;
  });
  for (const long of arrows) expect(long).toBeCloseTo(arrows[0] ?? 0);
  expect(arrows[0]).toBeGreaterThan(0.12);
  expect(arrows[0]).toBeLessThan(0.2);
});

test('larger things are drawn larger, though not by as much as they really are', () => {
  const sizes = [1188.3, 2439.4, 6371, 24_622, 69_911].map((km) =>
    drawnSize(km * 1e5, false, 0.29),
  );
  expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
  expect(sizes.at(-1)).toBeLessThan(drawnSize(6.957e10, true, 0.29));
});

test('the arrow shows the real speed, and the one for a circle at Earth’s distance fits a hand', () => {
  const scale = scaleOf(wide.space, 0);
  // Earth goes 2.5785 million km a day, so 0.5171 of its distance to the Sun in 30 days.
  const { x, y } = speedOf(
    { thing: 'world', at: { x: 0, y: -1 }, to: { x: 0.5171, y: -1 } },
    scale,
  );
  expect(x).toBeCloseTo(29.8, 0);
  expect(y).toBe(0);
  expect(speedOf({ thing: 'world', at: { x: 1, y: 1 }, to: null }, scale)).toEqual({ x: 0, y: 0 });
});

test('in the nearest view no planet is lost in the light of the Sun', () => {
  const scale = scaleOf(wide.space, 0);
  // Mercury at its closest, below or above the Sun, where the orbit is drawn flattest.
  expect(nearSun(0.3075 * scale * wide.space.flat, scale)).toBeGreaterThan(0.1);
  expect(nearSun(0.387 * scale, scale)).toBe(1);
  expect(nearSun(0, scale)).toBe(0);
});

test('the Moon is shown well clear of Earth, in its true direction, and all else where it is', () => {
  const now = newSandbox(Date.UTC(2027, 3, 1));
  const places = placesOf(now);
  const at = (name: string) => places[now.bodies.findIndex((body) => body.name === name)];
  const [earth, moon] = [at('Earth'), at('Moon')];
  if (!earth || !moon) throw new Error('No Earth or no Moon');
  const from = ({ x, y, z }: { x: number; y: number; z: number }) =>
    [x - earth.x, y - earth.y, z - earth.z] as const;
  const [real, shown] = [from(moon), from(moon.shown)];
  // Really 356,000 to 407,000 km away, and never so near on the screen that they touch.
  expect(Math.hypot(...real)).toBeGreaterThan(0.00237);
  expect(Math.hypot(...real)).toBeLessThan(0.00272);
  const far = Math.hypot(...shown);
  expect(far * 0.294).toBeGreaterThan(0.03);
  for (const k of [0, 1, 2] as const) {
    expect(shown[k] / far).toBeCloseTo(real[k] / Math.hypot(...real), 9);
  }
  for (const [i, { shown: seen, x, y, z }] of places.entries()) {
    if (now.bodies[i]?.name !== 'Moon') expect(seen).toMatchObject({ x, y, z });
  }
});
