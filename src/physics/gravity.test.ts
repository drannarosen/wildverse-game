import { describe, expect, test } from 'vitest';
import { advance, energy, LIGHT, type System, stride, system } from './gravity';

/** Where light is infinitely fast, Newton's gravity is exact, and so are Kepler's orbits. */
const NEWTON = Number.POSITIVE_INFINITY;

/** The Sun's GM and the Earth's distance, in cm and seconds. */
const SUN = 1.327124400412794e26;
const AU = 1.495978707e13;

/** A planet with no mass of its own, starting nearest to its star. */
const planet = (eccentricity: number, light = NEWTON) => {
  const near = AU * (1 - eccentricity);
  const speed = Math.sqrt((SUN * (1 + eccentricity)) / near);
  return system(
    [
      { gm: SUN, position: [0, 0, 0], velocity: [0, 0, 0] },
      { gm: 0, position: [near, 0, 0], velocity: [0, speed, 0] },
    ],
    light,
  );
};
const YEAR = 2 * Math.PI * Math.sqrt(AU ** 3 / SUN);

/** Kepler's exact answer, from solving his equation by Newton's method. */
function kepler(eccentricity: number, time: number): [number, number] {
  const mean = (2 * Math.PI * time) / YEAR;
  let angle = mean;
  for (let i = 0; i < 50; i++) {
    angle -= (angle - eccentricity * Math.sin(angle) - mean) / (1 - eccentricity * Math.cos(angle));
  }
  return [
    AU * (Math.cos(angle) - eccentricity),
    AU * Math.sqrt(1 - eccentricity ** 2) * Math.sin(angle),
  ];
}
const miss = ({ position }: System, eccentricity: number, time: number) => {
  const [x, y] = kepler(eccentricity, time);
  return Math.hypot((position[3] ?? 0) - x, (position[4] ?? 0) - y) / AU;
};

describe('one planet, against the exact answer of Kepler', () => {
  test.each([0, 0.3, 0.6, 0.9])('eccentricity %f', (eccentricity) => {
    for (const time of [0.13 * YEAR, 0.5 * YEAR, YEAR, 3.37 * YEAR]) {
      expect(miss(advance(planet(eccentricity), time), eccentricity, time)).toBeLessThan(1e-9);
    }
  });

  test('halving the step cuts the error by two to the twelfth', () => {
    const missWith = (steps: number) => {
      let now = planet(0.3);
      for (let i = 0; i < steps; i++) now = stride(now, (0.4 * YEAR) / steps).system;
      return miss(now, 0.3, 0.4 * YEAR);
    };
    const order = Math.log2(missWith(4) / missWith(8));
    expect(order).toBeGreaterThan(11);
    expect(order).toBeLessThan(13.5);
  });

  test('a smaller tolerance gives a smaller error', () => {
    const errors = [1e-6, 1e-8, 1e-10].map((tolerance) =>
      miss(advance(planet(0.6), YEAR, tolerance), 0.6, YEAR),
    );
    expect(errors[1]).toBeLessThan((errors[0] ?? 0) / 10);
    expect(errors[2]).toBeLessThan((errors[1] ?? 0) / 10);
  });

  test('it escapes above the square root of two times the circular speed, and not below', () => {
    const thrown = (times: number) => {
      const speed = times * Math.sqrt(SUN / AU);
      return system([
        { gm: SUN, position: [0, 0, 0], velocity: [0, 0, 0] },
        { gm: 0, position: [AU, 0, 0], velocity: [0, speed, 0] },
      ]);
    };
    /** Is it still going away after this many years? */
    const leaving = (times: number, years: number) => {
      const { position: p, velocity: v } = advance(thrown(times), years * YEAR);
      return (p[3] ?? 0) * (v[3] ?? 0) + (p[4] ?? 0) * (v[4] ?? 0) > 0;
    };
    // At 0.99 of escape speed the orbit is 50.25 AU across half its length, and takes 356 years.
    expect(leaving(Math.SQRT2 * 0.99, 200)).toBe(false);
    expect(leaving(Math.SQRT2 * 1.01, 200)).toBe(true);
  });
});

const threeHeavy = (light: number) =>
  system(
    [
      { gm: SUN, position: [0, 0, 0], velocity: [0, 0, 0] },
      { gm: SUN / 3, position: [AU, 0, 0], velocity: [0, 3.2e6, 4e5] },
      { gm: SUN / 50, position: [0, 3 * AU, 0], velocity: [-1.9e6, 0, 0] },
    ],
    light,
  );

describe('three heavy bodies that pull on each other', () => {
  const three = threeHeavy(NEWTON);
  const total = ({ gm, velocity }: System, axis: number) =>
    gm.reduce((sum, m, i) => sum + m * (velocity[3 * i + axis] ?? 0), 0);

  test('momentum and energy are kept', () => {
    const after = advance(three, 20 * YEAR);
    const scale = SUN * 1e6;
    for (const axis of [0, 1, 2]) {
      expect(Math.abs(total(after, axis) - total(three, axis)) / scale).toBeLessThan(1e-12);
    }
    expect(Math.abs(energy(after) / energy(three) - 1)).toBeLessThan(1e-10);
  });

  test('running time backwards returns to the start', () => {
    const back = advance(advance(three, 5 * YEAR), -5 * YEAR);
    for (const [i, x] of three.position.entries()) {
      expect(Math.abs((back.position[i] ?? 0) - x) / AU).toBeLessThan(1e-8);
    }
  });
});

test('two points that fall straight into each other are refused, not chased for ever', () => {
  const falling = system(
    [
      { gm: SUN, position: [0, 0, 0], velocity: [0, 0, 0] },
      { gm: SUN, position: [AU, 0, 0], velocity: [0, 0, 0] },
    ],
    NEWTON,
  );
  expect(() => advance(falling, YEAR)).toThrow('meet');
});

test('one body alone drifts in a straight line', () => {
  const alone = system([{ gm: SUN, position: [0, 0, 0], velocity: [1e5, 0, 0] }]);
  expect(advance(alone, 100).position[0]).toBeCloseTo(1e7, 3);
});

describe('relativity', () => {
  /** How far the nearest point of an orbit moves around in one lap, in radians. */
  function turnInOneLap(start: System, period: number): number {
    const opening = ({ position: p, velocity: v }: System) =>
      [3, 4, 5].reduce((sum, i) => sum + (p[i] ?? 0) * (v[i] ?? 0), 0);
    // It is nearest where it stops coming closer.
    let now = advance(start, 0.9 * period);
    let [early, late] = [0, 0.2 * period];
    for (let i = 0; i < 60; i++) {
      const middle = (early + late) / 2;
      if (opening(advance(now, middle)) > 0) late = middle;
      else early = middle;
    }
    now = advance(now, late);
    return Math.atan2(now.position[4] ?? 0, now.position[3] ?? 0);
  }

  test("Mercury's nearest point moves 43 arcseconds in a century, as Einstein found", () => {
    // Its mean distance and shape: https://ssd.jpl.nasa.gov/planets/approx_pos.html
    const [far, eccentricity] = [0.38709927 * AU, 0.20563593];
    const near = far * (1 - eccentricity);
    const speed = Math.sqrt((SUN * (1 + eccentricity)) / near);
    const start = (light: number) =>
      system(
        [
          { gm: SUN, position: [0, 0, 0], velocity: [0, 0, 0] },
          { gm: 0, position: [near, 0, 0], velocity: [0, speed, 0] },
        ],
        light,
      );
    const period = 2 * Math.PI * Math.sqrt(far ** 3 / SUN);
    const turn = turnInOneLap(start(LIGHT), period);
    // https://en.wikipedia.org/wiki/Tests_of_general_relativity
    const einstein = (6 * Math.PI * SUN) / (LIGHT ** 2 * far * (1 - eccentricity ** 2));
    expect(Math.abs(turn / einstein - 1)).toBeLessThan(1e-4);
    const century = (36525 * 86400) / period;
    expect(turn * century * (180 / Math.PI) * 3600).toBeCloseTo(42.98, 1);
    // Without relativity it stays where it is.
    expect(Math.abs(turnInOneLap(start(NEWTON), period) / einstein)).toBeLessThan(1e-4);
  });

  /**
   * The equations leave out what falls as the fourth power of the speed of light. So their own
   * energy may only drift by that much, and Newton's energy drifts by the square. No term could
   * be missing or have the wrong sign and still pass, as the energy comes from the Lagrangian.
   */
  test('with light twice as fast, the energy of three heavy bodies drifts sixteen times less', () => {
    const drift = (light: number, by: (now: System) => number) => {
      let now = threeHeavy(light);
      const first = by(now);
      let most = 0;
      for (let i = 0; i < 40; i++) {
        now = advance(now, YEAR / 20);
        most = Math.max(most, Math.abs(by(now) / first - 1));
      }
      return most;
    };
    const slow = 1e9;
    const own = drift(slow, energy) / drift(2 * slow, energy);
    expect(own).toBeGreaterThan(14);
    expect(own).toBeLessThan(18);
    const newtons = (now: System) => energy({ ...now, light: NEWTON });
    const others = drift(slow, newtons) / drift(2 * slow, newtons);
    expect(others).toBeGreaterThan(3.5);
    expect(others).toBeLessThan(4.5);
  });

  test('the step keeps its order when the pull depends on speed', () => {
    const [time, slow] = [0.4 * YEAR, 1e9];
    const exact = advance(planet(0.3, slow), time, 1e-14).position;
    const missWith = (steps: number) => {
      let now = planet(0.3, slow);
      for (let i = 0; i < steps; i++) now = stride(now, time / steps).system;
      return Math.hypot(...[3, 4].map((i) => (now.position[i] ?? 0) - (exact[i] ?? 0)));
    };
    const order = Math.log2(missWith(3) / missWith(6));
    expect(order).toBeGreaterThan(11);
    expect(order).toBeLessThan(14);
  });

  test('running time backwards returns to the start', () => {
    const start = threeHeavy(1e9);
    const back = advance(advance(start, 2 * YEAR), -2 * YEAR);
    for (const [i, x] of start.position.entries()) {
      expect(Math.abs((back.position[i] ?? 0) - x) / AU).toBeLessThan(1e-8);
    }
  });
});

describe('a planet that bulges at its middle', () => {
  const [EARTH, WIDE, J2] = [3.98600435507e20, 6.3781363e8, 0.00108262545];
  /** A small moon on a circle, tilted by this much against the planet's middle. */
  const moon = (tilt: number) => {
    // Both weigh, so both count for the speed of a circle.
    const speed = Math.sqrt((1.01 * EARTH) / (4 * WIDE));
    return system(
      [
        {
          ...{ gm: EARTH, position: [0, 0, 0], velocity: [0, 0, 0] },
          bulge: { strength: J2 * EARTH * WIDE ** 2, pole: [0, 0, 1] },
        },
        {
          gm: EARTH / 100,
          position: [4 * WIDE, 0, 0],
          velocity: [0, speed * Math.cos(tilt), speed * Math.sin(tilt)],
        },
      ],
      NEWTON,
    );
  };
  const lap = 2 * Math.PI * Math.sqrt((4 * WIDE) ** 3 / (1.01 * EARTH));

  test('energy and momentum are kept', () => {
    const after = advance(moon(0.5), 20 * lap);
    expect(Math.abs(energy(after) / energy(moon(0.5)) - 1)).toBeLessThan(1e-11);
    for (const axis of [0, 1, 2]) {
      const sum = ({ gm, velocity }: System) =>
        gm.reduce((all, m, i) => all + m * (velocity[3 * i + axis] ?? 0), 0);
      expect(Math.abs(sum(after) - sum(moon(0.5)))).toBeLessThan(1e-12 * EARTH * 1e5);
    }
  });

  test('the tilted orbit swings around the pole as fast as the known formula says', () => {
    const tilt = 0.5;
    const laps = 50;
    const { position: p, velocity: v } = advance(moon(tilt), laps * lap);
    const [r, u] = [0, 1].map((k) =>
      [0, 1, 2].map((i) => {
        const from = k ? v : p;
        return (from[3 + i] ?? 0) - (from[i] ?? 0);
      }),
    ) as [number[], number[]];
    const cross = (i: number, j: number) => (r[i] ?? 0) * (u[j] ?? 0) - (r[j] ?? 0) * (u[i] ?? 0);
    const node = Math.atan2(cross(1, 2), -cross(2, 0));
    // https://en.wikipedia.org/wiki/Nodal_precession , for a circle; the two pull on each other.
    const known = -1.5 * J2 * (1 / 4) ** 2 * Math.cos(tilt) * 2 * Math.PI * laps;
    expect(Math.abs(node / known - 1)).toBeLessThan(0.01);
  });
});
