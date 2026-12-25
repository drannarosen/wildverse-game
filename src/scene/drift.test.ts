import { describe, expect, test } from 'vitest';
import { LANES } from '../game/blaster';
import { COMING, pathOf, ROCK, rockAt, rockStill, seenAt, shipBox, touchedAt } from './drift';
import { tall, wide } from './layout';

const paths = Array.from({ length: 70 }, (_, id) => pathOf(id, id % LANES, 3));

describe.each([
  ['on its side', wide],
  ['upright', tall],
])('%s', (_, layout) => {
  const seen = (id: number, now: number) =>
    seenAt(rockAt(paths[id] as (typeof paths)[0], now, layout), layout.height);

  test('a touch beside the rocks finds the ship, the mice or the sky', () => {
    const { gun, mice, rock } = layout.blaster;
    expect(touchedAt(gun, layout, true)).toBe('ship');
    expect(touchedAt({ x: mice.x + 0.2, y: mice.y - 0.05 }, layout, true)).toBe('mice');
    expect(touchedAt({ x: rock(3).x + 0.1, y: rock(3).y }, layout, true)).toBe('sky');
    expect(touchedAt({ x: -0.5, y: -0.2 }, layout, true)).toBe('sky');
    // Before a game the ship is larger, and the mice fly past.
    const start = shipBox(layout, false);
    expect(start.half).toBeGreaterThan(shipBox(layout, true).half);
    expect(touchedAt(start, layout, false)).toBe('ship');
    expect(touchedAt(mice, layout, false)).toBe('sky');
  });

  test('an asteroid comes from far away, grows all the while, and then keeps its size', () => {
    for (const id of paths.keys()) {
      expect(seen(id, 3).size).toBeLessThan(0.2);
      for (let now = 3; now < 3 + COMING - 0.05; now += 0.05) {
        expect(seen(id, now + 0.05).size).toBeGreaterThan(seen(id, now).size);
      }
      for (let now = 3 + COMING; now < 60; now += 0.5) expect(seen(id, now).size).toBe(1);
    }
  });

  test('a finger can follow it, and nobody waits long for it, on an 11-inch iPad', () => {
    // One unit is at most 16 cm there. No faster than half a centimetre a second.
    for (const id of paths.keys()) {
      for (let now = 3; now < 40; now += 0.05) {
        const [here, next] = [seen(id, now), seen(id, now + 0.05)];
        const far = Math.hypot(next.x - here.x, next.y - here.y) * 16;
        expect(far / 0.05).toBeLessThan(0.5);
      }
      // After one second its number is nearly as large as it will be.
      expect(seen(id, 4).size).toBeGreaterThan(0.8);
    }
  });

  test('no two ever overlap where a finger can touch them, and all of each is on the screen', () => {
    let [nearest, widest] = [9, 0];
    for (let now = 3; now < 90; now += 0.25) {
      const spots = paths.map((_, id) => seen(id, now));
      for (const [i, a] of spots.entries()) {
        widest = Math.max(widest, Math.abs(a.x) + ROCK / 2);
        for (const [j, b] of spots.entries()) {
          if (j <= i || i % LANES === j % LANES) continue;
          nearest = Math.min(nearest, Math.hypot(a.x - b.x, a.y - b.y));
        }
      }
    }
    expect(widest).toBeLessThan(layout.width / 2);
    expect(nearest).toBeGreaterThanOrEqual(ROCK);
  });

  test('held still, it is in the middle of its lane', () => {
    for (const path of paths) {
      expect(rockStill(path, layout)).toEqual({ ...layout.blaster.rock(path.lane), z: 0 });
    }
  });
});
