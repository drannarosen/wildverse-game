import { describe, expect, test } from 'vitest';
import { merge, touching, upToContact } from './contact';
import { type System, system } from './gravity';

const SUN = 1.327124400412794e26;
const SUN_RADIUS = 6.957e10;
const EARTH_RADIUS = 6.371e8;
const AU = 1.495978707e13;
const radii = [SUN_RADIUS, EARTH_RADIUS];
const both = SUN_RADIUS + EARTH_RADIUS;

/** A world with no mass of its own, thrown from one astronomical unit. */
const thrown = (vx: number, vy: number, light?: number) =>
  system(
    [
      { gm: SUN, position: [0, 0, 0], velocity: [0, 0, 0] },
      { gm: 0, position: [AU, 0, 0], velocity: [vx, vy, 0] },
    ],
    light,
  );

/** Move on until something touches, or this long has passed. */
function follow(from: System, sizes: number[], seconds: number) {
  let [now, time] = [from, 0];
  while (time < seconds) {
    const next = upToContact(now, sizes, seconds - time);
    [now, time] = [next.system, time + next.time];
    if (next.contact) return { now, time, contact: next.contact };
  }
  return { now, time, contact: undefined };
}

describe('a world and the Sun', () => {
  test('let go at rest, it reaches the surface when Newton says', () => {
    const x = both / AU;
    const exact = Math.sqrt(AU ** 3 / (2 * SUN)) * (Math.acos(Math.sqrt(x)) + Math.sqrt(x - x * x));
    const { time, contact } = follow(thrown(0, 0, Number.POSITIVE_INFINITY), radii, 1e8);
    expect(contact).toEqual([0, 1]);
    expect(Math.abs(time / exact - 1)).toBeLessThan(1e-9);
    // The answer to know by heart: about 65 days.
    expect(time / 86400).toBeCloseTo(64.55, 1);
  });

  test.each([
    [0.99, true],
    [1.01, false],
  ])('passing at %f of the distance where they touch', (times, hits) => {
    // Sideways at the far end of an orbit whose near end is there.
    const near = times * both;
    const speed = Math.sqrt((2 * SUN * near) / (AU * (AU + near)));
    const { contact } = follow(thrown(0, speed), radii, 1e8);
    expect(contact !== undefined).toBe(hits);
  });

  test('it is stopped where they touch, not somewhere inside', () => {
    const { now } = follow(thrown(-3e6, 1e5), radii, 1e8);
    const [x = 0, y = 0] = now.position.slice(3);
    expect(Math.abs(Math.hypot(x, y) / both - 1)).toBeLessThan(1e-9);
  });
});

test('a quick pass between two looks is not missed', () => {
  // Two worlds that hardly pull on each other, crossing within one step.
  const speeding = (aside: number) =>
    system([
      { gm: 1, position: [0, 0, 0], velocity: [0, 0, 0] },
      { gm: 1, position: [-1e13, aside, 0], velocity: [1e8, 0, 0] },
    ]);
  const sizes = [1e9, 1e9];
  const hit = follow(speeding(1.9e9), sizes, 2e5);
  expect(hit.contact).toEqual([0, 1]);
  expect(hit.time).toBeCloseTo((1e13 - Math.sqrt(2e9 ** 2 - 1.9e9 ** 2)) / 1e8, 3);
  expect(follow(speeding(2.1e9), sizes, 2e5).contact).toBeUndefined();
});

test('worlds that touch become one, with the same mass, momentum and middle', () => {
  const three = system([
    { gm: 3, position: [0, 0, 0], velocity: [1, 2, 0] },
    { gm: 7, position: [100, 0, 0], velocity: [5, 5, 5] },
    { gm: 1, position: [4, 0, 0], velocity: [-3, 6, 4] },
  ]);
  const merged = merge(three, 0, 2);
  expect(merged.gm).toEqual([4, 7]);
  expect([...merged.position]).toEqual([1, 0, 0, 100, 0, 0]);
  expect([...merged.velocity]).toEqual([0, 3, 1, 5, 5, 5]);
  // What moved in the crash turns to heat: half the shared mass, 3 × 1 / 4, times 48.
  const moving = ({ gm, velocity: v }: System) =>
    gm.reduce(
      (sum, m, i) => sum + (m / 2) * v.slice(3 * i, 3 * i + 3).reduce((q, x) => q + x * x, 0),
      0,
    );
  expect(moving(three) - moving(merged)).toBeCloseTo(18);
  expect(merged.step).toBeGreaterThan(0);
});

test('two that already touch are found at once', () => {
  const start = system([
    { gm: SUN, position: [0, 0, 0], velocity: [0, 0, 0] },
    { gm: 0, position: [both / 2, 0, 0], velocity: [0, 0, 0] },
  ]);
  expect(touching(start, radii)).toEqual([0, 1]);
  expect(upToContact(start, radii, 100)).toMatchObject({ time: 0, contact: [0, 1] });
});
