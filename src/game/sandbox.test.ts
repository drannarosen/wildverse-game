import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { AU, DAY, gmOf, radiusOf, solarSystem } from '../content/solarSystem';
import { readTables, realSky } from '../physics/realSky';
import {
  ALL_OUT,
  buttonsAfter,
  type Change,
  change,
  type Event,
  MOST_THROWN,
  middleOf,
  newSandbox,
  nextToFind,
  pass,
  type Sandbox,
  sampleThrow,
  type Thing,
  throwWorld,
  ways,
} from './sandbox';

const start = Date.parse(`${solarSystem.start}Z`) - 69_000;
const real = newSandbox(start);
/** Speed on a circle one astronomical unit from the Sun, in cm/s. */
const CIRCLE = Math.sqrt(gmOf('Sun') / AU);

/** Let many days pass, as the game does, a little in each frame. */
function wait(from: Sandbox, days: number, frame = 0.4) {
  let now = from;
  const events: (Event & { day: number })[] = [];
  for (let day = 0; day < days; day += frame) {
    const { after, events: more } = pass(now, frame * DAY, 1000);
    now = after;
    events.push(...more.map((event) => ({ ...event, day })));
  }
  return { now, events, types: events.map(({ type }) => type) };
}
const thrown = (thing: Thing, vx: number, vy: number, x = 0, y = -1) =>
  throwWorld(real, thing, { x: x * AU, y: y * AU }, { x: vx * CIRCLE, y: vy * CIRCLE });
const named = ({ bodies, system }: Sandbox, name: string) => {
  const i = bodies.findIndex((body) => body.name === name);
  return { x: system.position[3 * i] ?? 0, y: system.position[3 * i + 1] ?? 0, i };
};

describe('one small world', () => {
  test('let go, it falls into the Sun after 65 days', () => {
    const { events, now } = wait(thrown('world', 0, 0), 80);
    expect(events.map(({ type }) => type)).toEqual(['fell']);
    expect(events[0]?.day).toBeGreaterThan(64);
    expect(events[0]?.day).toBeLessThan(65.5);
    expect(now.bodies.some((body) => body.thrown)).toBe(false);
  });

  test('sideways at the right speed, it goes around once in a year, and is told once', () => {
    const { events } = wait(thrown('world', 1, 0), 800);
    expect(events.map(({ type }) => type)).toEqual(['around']);
    expect(events[0]?.day).toBeGreaterThan(355);
    expect(events[0]?.day).toBeLessThan(375);
  });

  test('the other way round works too', () => {
    expect(wait(thrown('world', -0.9, 0, 0, 1.1), 700).types).toEqual(['around']);
  });

  test('it leaves for ever just above the square root of two, and not just below', () => {
    expect(wait(thrown('world', 1.45, 0), 1500, 2).types).toEqual(['away']);
    expect(wait(thrown('world', 1.38, 0), 1500, 2).types).toEqual([]);
  });

  // The planets are somewhere else each time, and pull on them a little.
  test.each([0, 90, 180, 270])(
    'thrown together from a keyboard %i days on, each goes its own way',
    (later) => {
      let all = newSandbox(start + later * 86_400_000);
      for (const n of [0, 1, 2]) {
        const { at, speed } = sampleThrow(n);
        all = throwWorld(all, 'world', at, speed);
      }
      const { events } = wait(all, 400);
      const day = (type: Event['type']) => events.find((event) => event.type === type)?.day ?? 0;
      expect(events.map(({ type }) => type).sort()).toEqual(['around', 'away', 'fell']);
      // Kepler's third law, from 65 days and from a year at Earth's distance.
      expect(Math.abs(day('fell') / (64.6 * 0.85 ** 1.5) - 1)).toBeLessThan(0.03);
      expect(Math.abs(day('around') / (365.25 * 0.85 ** 1.5) - 1)).toBeLessThan(0.03);
    },
  );

  test('one that is far beyond Neptune, and leaving, is let go of', () => {
    const { now, types } = wait(thrown('world', 4, 0), 4000, 10);
    expect(types).toEqual(['away']);
    expect(now.bodies).toHaveLength(solarSystem.bodies.length);
  });
});

describe('worlds that meet', () => {
  test('the larger stays, with both masses, and the other is gone', () => {
    // A Jupiter, and beside it a small world close enough to be pulled in.
    const giant = thrown('giant', 1, 0);
    const near = throwWorld(giant, 'world', { x: 3e10, y: -AU }, { x: CIRCLE, y: 0 });
    const { now, events } = wait(near, 3, 0.05);
    expect(events.map(({ type, body }) => [type, body.name])).toEqual([['crash', 'world']]);
    const last = now.bodies.at(-1);
    expect(last?.name).toBe('giant');
    expect(now.system.gm.at(-1)).toBeCloseTo(gmOf('Jupiter') + gmOf('Earth'), -9);
    const both = Math.cbrt(radiusOf('Jupiter') ** 3 + radiusOf('Earth') ** 3);
    expect(last?.radius).toBeCloseTo(both, -3);
  });

  test('the Sun is always the one that stays', () => {
    const { now, types } = wait(thrown('star', 0, 0), 80);
    expect(types).toContain('fell');
    expect(now.bodies[0]?.name).toBe('Sun');
    expect(now.system.gm[0]).toBeCloseTo(2 * gmOf('Sun'), -14);
    // Twice the stuff is a ball 1.26 times as wide.
    expect((now.bodies[0]?.radius ?? 0) / (real.bodies[0]?.radius ?? 1)).toBeCloseTo(2 ** (1 / 3));
  });
});

test('a star thrown in can throw a planet out', () => {
  const { types } = wait(thrown('star', 1.1, 0.3, 0.2, -1.3), 4000, 1);
  expect(types).toContain('lost');
});

test('the planets are where they are today, whatever day it is', () => {
  const year = newSandbox(start + 365 * DAY * 1000);
  const { later } = solarSystem.bodies.find(({ name }) => name === 'Earth') ?? { later: [] };
  const { x, y } = named(year, 'Earth');
  expect(Math.hypot(x / 1e5 - (later[0]?.[0] ?? 0), y / 1e5 - (later[0]?.[1] ?? 0))).toBeLessThan(
    100,
  );
  // Before the data begins, time is run backward.
  const before = newSandbox(start - 9 * DAY * 1000);
  const { now } = wait(before, 9, 1);
  const [then, first] = [named(now, 'Mars'), named(real, 'Mars')];
  expect(Math.hypot(then.x - first.x, then.y - first.y)).toBeLessThan(1e5);
});

test('the path drawn before a planet has moved is the one it then follows', () => {
  // Long enough for Jupiter to be past the gap at the end of its last lap.
  const { now } = wait(real, 400, 2);
  for (const name of ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter']) {
    const { path } = real.bodies.find((body) => body.name === name) ?? { path: [] };
    expect(path.length, name).toBeGreaterThan(600);
    const { x, y } = named(now, name);
    const middle = middleOf(now);
    const far = Math.hypot(x, y);
    const nearest = Math.min(
      ...Array.from({ length: path.length / 3 }, (_, i) =>
        Math.hypot((path[3 * i] ?? 0) - x + middle.x, (path[3 * i + 1] ?? 0) - y + middle.y),
      ),
    );
    expect(nearest / far, name).toBeLessThan(0.02);
  }
});

test('a path has no corners, even close to the Sun', () => {
  const { now } = wait(thrown('world', 0.2, 0), 60);
  const { path } = now.bodies.at(-1) ?? { path: [] };
  let sharpest = 0;
  for (let i = 6; i < path.length; i += 3) {
    const step = (k: number) => [0, 1, 2].map((d) => (path[k + d] ?? 0) - (path[k - 3 + d] ?? 0));
    const [a, b] = [step(i - 3), step(i)];
    const dot = a.reduce((sum, x, d) => sum + x * (b[d] ?? 0), 0);
    sharpest = Math.max(
      sharpest,
      Math.acos(Math.min(dot / Math.hypot(...a) / Math.hypot(...b), 1)),
    );
  }
  expect((sharpest * 180) / Math.PI).toBeLessThan(8);
});

test('with too much to work out, time slows and nothing is skipped', () => {
  const { after, passed } = pass(real, 100 * DAY, 5);
  expect(passed).toBeGreaterThan(0);
  expect(passed).toBeLessThan(100 * DAY);
  expect(after.time - real.time).toBeCloseTo(passed, 3);
});

test('a star thrown in does not make the view jump, and it settles between the two', () => {
  const later = thrown('star', 0.9, 0);
  const [before, after] = [middleOf(real), middleOf(later)];
  for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const) {
    expect(Math.abs(after[k] - before[k])).toBeLessThan(k.startsWith('v') ? 1 : 1e4);
  }
  // No planet's path has a corner where the star came in.
  const { now } = wait(later, 20);
  for (const name of ['Earth', 'Mars']) {
    const { path } = now.bodies.find((body) => body.name === name) ?? { path: [] };
    const steps = Array.from({ length: path.length / 3 - 1 }, (_, i) =>
      Math.hypot(
        (path[3 * i + 3] ?? 0) - (path[3 * i] ?? 0),
        (path[3 * i + 4] ?? 0) - (path[3 * i + 1] ?? 0),
      ),
    );
    expect(Math.max(...steps) / AU, name).toBeLessThan(0.1);
  }
  const { now: settled } = wait(later, 400);
  const { system, bodies } = settled;
  if (bodies.at(-1)?.name === 'star') {
    const [sun, star] = [named(settled, 'Sun'), named(settled, 'star')];
    const middle = middleOf(settled);
    const far = Math.hypot(sun.x - star.x, sun.y - star.y);
    const off = Math.hypot((sun.x + star.x) / 2 - middle.x, (sun.y + star.y) / 2 - middle.y);
    expect(off / far, `${system.gm.length}`).toBeLessThan(0.2);
  }
});

test('the sky can hold only so many', () => {
  let now = real;
  for (let i = 0; i < MOST_THROWN + 3; i++) {
    now = throwWorld(now, 'world', { x: (1 + i / 9) * AU, y: 0 }, { x: 0, y: CIRCLE });
  }
  expect(now.bodies).toHaveLength(solarSystem.bodies.length + MOST_THROWN);
});

describe('the buttons come one after another', () => {
  test('nothing but the sky at first, and everything after a few throws', () => {
    expect(buttonsAfter(0, 0)).toEqual({
      ...{ look: false, things: [], pause: false, putBack: false, change: false },
    });
    expect(buttonsAfter(ALL_OUT, 0)).toEqual({
      ...{ look: true, things: ['world', 'giant', 'star'] },
      ...{ pause: true, putBack: true, change: true },
    });
  });

  test('each throw brings something, and nothing is taken away again', () => {
    const count = (seen: number) => {
      const { look, things, pause, putBack } = buttonsAfter(seen, 0);
      return Number(look) + things.length + Number(pause) + Number(putBack);
    };
    for (let seen = 1; seen <= ALL_OUT; seen++) {
      expect(count(seen), `${seen}`).toBeGreaterThan(count(seen - 1));
    }
    expect(count(ALL_OUT + 5)).toBe(count(ALL_OUT));
  });

  test('what the crew speaks of is there', () => {
    // "Look from farther away" is only said about a throw, which then counts.
    expect(buttonsAfter(1, 0).look).toBe(true);
    // "You found all three ways! Now throw anything. Even a star."
    expect(buttonsAfter(ways.length, 0).things).toContain('star');
    // "The sky is full. Put the planets back", even if no throw has ended yet.
    expect(buttonsAfter(0, MOST_THROWN).putBack).toBe(true);
  });
});

test('what to find next is the first they have not found', () => {
  expect(nextToFind([])).toBe('fell');
  expect(nextToFind(['fell'])).toBe('around');
  expect(nextToFind(['around', 'fell'])).toBe('away');
  expect(nextToFind(['away', 'around', 'fell'])).toBeUndefined();
});

describe('what if', () => {
  const idOf = (name: string) => real.bodies.find((body) => body.name === name)?.id ?? -1;
  const make = (name: string, ways: Change[], from = real) =>
    ways.reduce((now, how) => change(now, idOf(name), how), from);
  const fromSun = (now: Sandbox, name: string) => {
    const [a, b] = [named(now, name), named(now, 'Sun')];
    return Math.hypot(a.x - b.x, a.y - b.y) / AU;
  };
  /** The nearest and farthest that Earth comes to the Sun in this many days, in its distances. */
  const reach = (from: Sandbox, days: number) => {
    let [now, near, far] = [from, Number.POSITIVE_INFINITY, 0];
    for (let day = 0; day < days; day++) {
      now = pass(now, DAY, 1000).after;
      const away = fromSun(now, 'Earth');
      [near, far] = [Math.min(near, away), Math.max(far, away)];
    }
    return { near, far };
  };

  test('nothing jumps: the sandbox begins where the real sky has the Sun and Moon', () => {
    const file = readFileSync(new URL('../content/ephemeris.bin', import.meta.url));
    const tables = readTables(new Uint8Array(file).buffer);
    for (const year of [2026, 2027, 2030, 2036]) {
      const at = Date.parse(`${year}-12-24T00:00:00Z`);
      const { system, bodies } = newSandbox(at);
      const sky = realSky(at / 1000, tables);
      const away = (name: string) => {
        const [i, j] = [name, 'Earth'].map((one) => bodies.findIndex((body) => body.name === one));
        return [0, 1, 2].map(
          (k) =>
            ((system.position[3 * (i ?? 0) + k] ?? 0) - (system.position[3 * (j ?? 0) + k] ?? 0)) /
            1e5,
        );
      };
      // The two are turned differently, so lengths are compared, and the angle between them.
      const [moon, sun] = [away('Moon'), away('Sun')];
      const angle = (a: number[], b: number[]) =>
        Math.acos(
          a.reduce((sum, x, k) => sum + x * (b[k] ?? 0), 0) / Math.hypot(...a) / Math.hypot(...b),
        );
      expect(Math.abs(Math.hypot(...moon) - Math.hypot(...sky.moon)), `${year}`).toBeLessThan(10);
      expect(Math.abs(angle(moon, sun) - angle(sky.moon, sky.sun)), `${year}`).toBeLessThan(2e-4);
    }
  });

  test('without the Sun, Earth flies straight on', () => {
    const { x, y, i } = named(real, 'Earth');
    const [vx = 0, vy = 0] = real.system.velocity.slice(3 * i);
    const { now, types } = wait(make('Sun', ['gone']), 100);
    const later = named(now, 'Earth');
    const straight = Math.hypot(later.x - x - vx * now.time, later.y - y - vy * now.time);
    expect(Math.abs(now.time / DAY - 100)).toBeLessThan(1);
    expect(straight / AU).toBeLessThan(0.002);
    expect(types).not.toContain('crash');
    // It keeps its place in the list, and nothing can hit it.
    expect(now.bodies[0]?.name).toBe('Sun');
    expect(now.bodies[0]?.gone).toBe(true);
  });

  // Halve the Sun, and a planet's energy is (GM / 2) (1 / r - 1 / a): it leaves if it is nearer
  // than its mean distance, as Earth is in January and is not in July.
  test('with half the Sun, Earth is lost in January and stays in July', () => {
    const leaves = (at: Sandbox) =>
      wait(make('Sun', ['lighter'], at), 3000, 5).events.some(
        ({ type, body }) => type === 'lost' && body.name === 'Earth',
      );
    expect(leaves(real)).toBe(true);
    expect(leaves(newSandbox(start + 183 * 86_400_000))).toBe(false);
  });

  test('with twice the Sun, Earth swings in to a third of its distance and back', () => {
    const { near, far } = reach(make('Sun', ['heavier']), 300);
    // From Kepler: a = 1 / (2 / r - 1 / (2 a0)), with r = 0.9833 and a0 = 1.
    expect(near).toBeGreaterThan(0.31);
    expect(near).toBeLessThan(0.34);
    expect(far).toBeLessThan(1);
  });

  test('without Jupiter, or with one eight times as heavy, Earth hardly notices in a year', () => {
    const usual = wait(real, 365).now;
    for (const ways of [['gone'], ['heavier', 'heavier', 'heavier']] as Change[][]) {
      const { now } = wait(make('Jupiter', ways), 365);
      const [a, b, c, d] = [
        named(now, 'Earth'),
        named(now, 'Sun'),
        named(usual, 'Earth'),
        named(usual, 'Sun'),
      ];
      const moved = Math.hypot(a.x - b.x - c.x + d.x, a.y - b.y - c.y + d.y) / AU;
      expect(moved, `${ways}`).toBeLessThan(ways.length > 1 ? 0.007 : 0.001);
    }
  });

  test('ten doublings make Jupiter about as heavy as the Sun', () => {
    const heavy = make('Jupiter', Array(10).fill('heavier'));
    const { i } = named(heavy, 'Jupiter');
    expect((heavy.system.gm[i] ?? 0) / gmOf('Sun')).toBeCloseTo(1024 / 1047.35, 3);
    expect(heavy.changed).toEqual([{ name: 'Jupiter', times: 1024 }]);
  });

  test('lighter undoes heavier, and then nothing is changed', () => {
    const back = make('Mars', ['heavier', 'heavier', 'lighter', 'lighter']);
    expect(back.changed).toEqual([]);
    expect(back.system.gm).toEqual(real.system.gm);
  });

  test('there is an end to it, both ways, and then nothing at all happens', () => {
    const [most, least] = [
      make('Sun', Array(3).fill('heavier')),
      make('Sun', Array(3).fill('lighter')),
    ];
    expect(most.changed).toEqual([{ name: 'Sun', times: 8 }]);
    expect(change(most, 0, 'heavier')).toBe(most);
    expect(least.changed).toEqual([{ name: 'Sun', times: 1 / 8 }]);
    expect(change(least, 0, 'lighter')).toBe(least);
  });

  test('what is gone stays gone, and what was thrown cannot be changed', () => {
    const none = make('Sun', ['gone']);
    expect(change(none, 0, 'heavier')).toBe(none);
    const without = make('Moon', ['gone']);
    expect(without.bodies.some(({ name }) => name === 'Moon')).toBe(false);
    expect(without.system.gm).toHaveLength(real.system.gm.length - 1);
    const world = thrown('world', 1, 0);
    expect(change(world, world.bodies.at(-1)?.id ?? -1, 'heavier')).toBe(world);
  });

  test.each([
    ['Sun', 'gone'],
    ['Sun', 'heavier'],
    ['Jupiter', 'gone'],
    ['Earth', 'heavier'],
  ] as const)('the view does not jump when it is the %s and %s', (name, how) => {
    const [before, after] = [middleOf(real), middleOf(make(name, [how]))];
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz'] as const) {
      expect(Math.abs(after[k] - before[k])).toBeLessThan(k.startsWith('v') ? 1 : 1e4);
    }
  });

  test('a world thrown where there is no Sun flies on and never falls', () => {
    const none = make('Sun', ['gone']);
    const with1 = throwWorld(none, 'world', { x: 0.5 * AU, y: 0 }, { x: -CIRCLE / 4, y: 0 });
    const { types } = wait(with1, 400, 1);
    expect(types).not.toContain('fell');
    expect(types).not.toContain('around');
  });
});
