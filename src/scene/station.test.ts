import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { air } from '../physics/air';
import { readTables, realSky, type Vector } from '../physics/realSky';
import { EDGE, FAR_FROM_POLES, MOON_ABOVE, stationFor, TAN } from './station';

const tables = readTables(
  new Uint8Array(readFileSync(new URL('../content/ephemeris.bin', import.meta.url))).buffer,
);
const degrees = 180 / Math.PI;
const WIDE = 1.6;
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vector) => a.map((x) => x / Math.hypot(...a)) as Vector;
const start = Date.parse('2026-12-24T00:00:00Z') / 1000;
const skies = Array.from({ length: 200 }, (_, i) => realSky(start + i * 3.1e6, tables));

describe('where Nova Station floats', () => {
  it('always has the Moon at the same height above the edge of Earth', () => {
    for (const sky of skies) {
      const { eye } = stationFor(sky, WIDE);
      const toMoon = unit(sky.moon.map((x, i) => x - (eye[i] as number)) as Vector);
      const above = Math.asin(dot(toMoon, unit(eye))) * degrees + EDGE;
      expect(above).toBeCloseTo(MOON_ABOVE, 3);
    }
  });

  // An iPad upright, an iPad on its side, a laptop, a wide screen and a phone.
  it.each([0.695, 1.44, 1.6, 1.78, 2.17])(
    'shows no part of Earth without a map, on a screen %f times as wide as high',
    (across) => {
      for (const sky of skies) {
        const { eye, forward, side, top } = stationFor(sky, across);
        let farthest = 0;
        for (let y = -1; y <= 1; y += 0.05) {
          for (let x = -across; x <= across + 0.001; x += across / 8) {
            const way = unit(
              forward.map(
                (f, i) => f + ((side[i] as number) * x + (top[i] as number) * y) * TAN,
              ) as Vector,
            );
            const near = dot(eye, way);
            const inside = near * near - dot(eye, eye) + air.ground ** 2;
            if (inside < 0) continue;
            const z = eye[2] - way[2] * (near + Math.sqrt(inside));
            farthest = Math.max(farthest, Math.abs(Math.asin(z / air.ground)) * degrees);
          }
        }
        expect(farthest).toBeLessThan(FAR_FROM_POLES + 0.3);
      }
    },
  );

  it('is in sunlight, or sees the Sun rise when the Moon is new', () => {
    for (const sky of skies) {
      const { eye } = stationFor(sky, WIDE);
      const [sun, moon] = [unit(sky.sun), unit(sky.moon)];
      if (dot(sun, moon) < Math.cos(43 / degrees)) {
        expect(dot(unit(eye), sun)).toBeGreaterThan(Math.cos(72 / degrees));
      }
    }
  });

  it('drifts, and does not jump, while someone is looking', () => {
    let before = stationFor(realSky(start, tables), WIDE);
    for (let i = 1; i < 720; i++) {
      const now = stationFor(realSky(start + i * 60, tables), WIDE, before);
      // Earth turns a quarter of a degree in a minute, and the station may slide along as well.
      const moved = Math.acos(Math.min(dot(unit(now.eye), unit(before.eye)), 1)) * degrees;
      expect(moved).toBeLessThan(1);
      before = now;
    }
  });
});
