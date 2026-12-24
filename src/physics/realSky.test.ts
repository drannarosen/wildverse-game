import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { covers, readTables, realSky, type Vector } from './realSky';
import checks from './realSky.check.json' with { type: 'json' };

const tables = readTables(
  new Uint8Array(readFileSync(new URL('../content/ephemeris.bin', import.meta.url))).buffer,
);
const apart = (a: Vector, b: Vector) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const size = (a: Vector) => Math.hypot(...a);
const degrees = 180 / Math.PI;
const at = (when: string) => Date.parse(when) / 1000;

describe('the real sky', () => {
  // The checks come from DE440 and ERFA by a longer way: art/sky/ephemeris.py.
  it('puts the Moon within 1 km of where JPL has it, at 12 moments in 20 years', () => {
    for (const { unix, moon } of checks) {
      expect(apart(realSky(unix, tables).moon, moon as Vector)).toBeLessThan(1);
    }
  });

  it('puts the Sun within a tenth of an arcsecond', () => {
    for (const { unix, sun } of checks) {
      const mine = realSky(unix, tables).sun;
      expect(apart(mine, sun as Vector) / size(mine)).toBeLessThan(0.1 / 3600 / degrees);
    }
  });

  // JPL Horizons, seen from the middle of Earth: longitude and latitude on the Moon that face
  // Earth, and those under the Sun. https://ssd.jpl.nasa.gov/horizons/
  it.each([
    ['2026-12-17T03:00:00Z', [352.417848, -3.437172], [83.663215, -1.337952]],
    ['2026-12-24T01:30:00Z', [359.544018, -5.070981], [359.467547, -1.191026]],
  ] as const)('turns the Moon as it really is turned at %s', (when, earth, sun) => {
    const sky = realSky(at(when), tables);
    const onMoon = (v: Vector) => {
      const [x, y, z] = sky.toMoon.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]) as [
        number,
        number,
        number,
      ];
      return [
        (Math.atan2(y, x) * degrees + 360) % 360,
        Math.asin(z / Math.hypot(x, y, z)) * degrees,
      ];
    };
    const fromMoon = (v: Vector): Vector => [
      v[0] - sky.moon[0],
      v[1] - sky.moon[1],
      v[2] - sky.moon[2],
    ];
    for (const [mine, theirs] of [
      [onMoon(fromMoon([0, 0, 0])), earth],
      [onMoon(fromMoon(sky.sun)), sun],
    ] as const) {
      expect(Math.abs((mine[0] as number) - theirs[0])).toBeLessThan(0.01);
      expect(Math.abs((mine[1] as number) - theirs[1])).toBeLessThan(0.01);
    }
  });

  // The middle of the Moon's shadow on the ground, by NASA (F. Espenak), in minutes after 0h UT:
  // https://eclipse.gsfc.nasa.gov/SEpath/SEpath2001/SE2027Aug02Tpath.html
  it("lays the Moon's shadow of 2 August 2027 within 10 km of NASA's path", () => {
    const path = [
      [540, 35 + 28.6 / 60, 3 + 49.1 / 60],
      [580, 30 + 38.3 / 60, 23 + 48.5 / 60],
      [600, 26 + 53.3 / 60, 31 + 0.8 / 60],
      [640, 17 + 32 / 60, 43 + 23 / 60],
      [680, 5 + 8.3 / 60, 57 + 39.1 / 60],
    ] as const;
    // Earth is a ball flattened by 1 part in 298.257 (WGS 84). Stretched upright, it is round.
    const [wide, stretch] = [6378.137, 1 / (1 - 1 / 298.257223563)];
    for (const [minute, latitude, longitude] of path) {
      const { sun, moon } = realSky(at('2027-08-02T00:00:00Z') + minute * 60, tables);
      const from: Vector = [moon[0], moon[1], moon[2] * stretch];
      const way: Vector = [moon[0] - sun[0], moon[1] - sun[1], (moon[2] - sun[2]) * stretch];
      const [a, b, c] = [
        way[0] ** 2 + way[1] ** 2 + way[2] ** 2,
        from[0] * way[0] + from[1] * way[1] + from[2] * way[2],
        from[0] ** 2 + from[1] ** 2 + from[2] ** 2 - wide ** 2,
      ];
      const t = (-b - Math.sqrt(b * b - a * c)) / a;
      const [lat, lon] = [latitude / degrees, longitude / degrees];
      const flat = 1 / stretch ** 2;
      const n = wide / Math.sqrt(1 - (1 - flat) * Math.sin(lat) ** 2);
      const nasa: Vector = [
        n * Math.cos(lat) * Math.cos(lon),
        n * Math.cos(lat) * Math.sin(lon),
        n * flat * Math.sin(lat),
      ];
      const mine: Vector = [
        from[0] + t * way[0],
        from[1] + t * way[1],
        (from[2] + t * way[2]) / stretch,
      ];
      expect(apart(mine, nasa)).toBeLessThan(10);
    }
  });

  it('knows which years it covers, and never guesses outside them', () => {
    expect(covers(at('2026-12-25T00:00:00Z'), tables)).toBe(true);
    expect(covers(at('2046-11-01T00:00:00Z'), tables)).toBe(true);
    expect(covers(0, tables)).toBe(false);
    expect(() => realSky(0, tables)).toThrow(RangeError);
  });
});
