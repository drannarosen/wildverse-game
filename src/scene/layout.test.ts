import { describe, expect, test } from 'vitest';
import { destinations } from '../content/destinations';
import { type ForgeSkill, forgeSkills, levelsOf, sharedFusion } from '../content/forgeLevels';
import { marsPlaces, placeNames } from '../content/marsPlaces';
import { lapsLevels, ringLevels } from '../content/rhythmLevels';
import { soundLevels } from '../content/soundLevels';
import { trappist, trappistInner } from '../content/worlds';
import { LANES } from '../game/blaster';
import { type Problem, roomFor } from '../game/forge';
import { RULERS } from '../game/heights';
import { pilotSkill, pilots } from '../game/mission';
import { BEATS } from '../game/rhythm';
import { things } from '../game/sandbox';
import { ROCK, SWAY, shipBox } from './drift';
import {
  ATLAS,
  AWARD,
  aimed,
  arrowsFor,
  BADGE,
  bellSpot,
  boardFor,
  CORNER,
  DOTS_BELOW,
  EGG,
  FORGE_STEP,
  FUSE,
  GLOBE,
  GROWN_UPS,
  HOME_EGG,
  LOADED,
  layoutFor,
  MACHINE,
  MOON,
  moonIn,
  onLine,
  onOrbit,
  orbitOf,
  PET,
  PICK,
  PIECE,
  PILOT,
  PLANET,
  PLATE,
  type Spot,
  scalesOf,
  THING,
  tall,
  unitOf,
  WALL_ORION,
  wide,
} from './layout';

const problems: Problem[] = (Object.keys(forgeSkills) as ForgeSkill[]).flatMap((skill) =>
  levelsOf(skill).flatMap(({ goals, pieces, places }) =>
    goals.map((goal) => ({ ...goal, pieces, places })),
  ),
);

/** An 11-inch iPad: 1640 by 2360 pixels at 264 to the inch, two of them to each of the page's. */
const IPAD = { short: 820, long: 1180, perCm: 264 / 2 / 2.54 };

test('a screen on its side and one held upright each get their own layout', () => {
  expect(layoutFor(IPAD.long / IPAD.short)).toBe(wide);
  expect(layoutFor(1440 / 900)).toBe(wide);
  expect(layoutFor(IPAD.short / IPAD.long)).toBe(tall);
  expect(layoutFor(3 / 4)).toBe(tall);
});

test('nothing to touch is smaller than 2 cm on an 11-inch iPad, either way up', () => {
  const smallest = Math.min(
    PIECE,
    FUSE,
    BADGE,
    EGG,
    CORNER,
    ATLAS,
    GLOBE,
    PICK,
    PILOT,
    WALL_ORION,
    HOME_EGG,
    MOON,
    PET,
    MACHINE,
    ROCK,
    LOADED,
  );
  for (const [across, down] of [
    [IPAD.long, IPAD.short],
    [IPAD.short, IPAD.long],
  ] as const) {
    const unit = unitOf(across / down) * down;
    expect((smallest * unit) / IPAD.perCm).toBeGreaterThan(2);
  }
});

type Button = Spot & { size: number; name: string };

describe.each([
  ['on its side', wide],
  ['upright', tall],
])('%s', (_, layout) => {
  const { radio, music, badges, egg, atlas, back, leave, orbit, out, outTogether } = layout;
  const { system, line, station } = layout;
  const corners: Button[] = [
    { ...radio, size: CORNER, name: 'radio' },
    { ...music, size: CORNER, name: 'music' },
  ];
  /** Round buttons that touch or leave the screen, by name. */
  const clashes = (buttons: Button[]) =>
    buttons.flatMap((a, i) => [
      ...(Math.abs(a.x) + a.size / 2 > layout.width / 2 ? [`${a.name} is off the side`] : []),
      ...(Math.abs(a.y) + a.size / 2 > layout.height / 2 ? [`${a.name} is off the end`] : []),
      ...buttons
        .slice(i + 1)
        .filter((b) => Math.hypot(a.x - b.x, a.y - b.y) < (a.size + b.size) / 2)
        .map((b) => `${a.name} touches ${b.name}`),
    ]);
  const buttonsOf = (problem: Problem, together: boolean, pilot: (typeof pilots)[number]) => {
    const board = boardFor(layout, pilot, together, problem);
    const had = problem.start.length;
    const room = roomFor(problem);
    return [
      { ...board.fuse, size: FUSE, name: `${pilot} fuse` },
      ...problem.pieces.map((piece, i) => ({
        ...board.tray(i, problem.pieces.length),
        ...{ size: PIECE, name: `${pilot} add ${piece}` },
      })),
      ...Array.from({ length: room }, (_, i) => ({
        ...board.place(had + i, had + room),
        ...{ size: LOADED, name: `${pilot} piece ${i}` },
      })),
    ];
  };

  test('at Nova Station no two things to touch are over each other, whatever Nova picks', () => {
    const { pilots: badge } = station;
    for (const pick of destinations.keys()) {
      const places = [
        { ...music, size: CORNER, name: 'music' },
        { ...moonIn(station.sky), size: MOON, name: 'the Moon' },
        ...destinations.map((name, i) => ({
          x: station.globe(i).x,
          y: station.globe(i).y + (i === pick ? station.lift : 0),
          ...{ size: i === pick ? PICK : GLOBE, name },
        })),
        ...pilots.map((name) => ({ ...badge[name], size: PILOT, name })),
        { ...station.orion, size: WALL_ORION, name: 'Orion' },
        { ...station.egg, size: HOME_EGG, name: 'the egg' },
        { ...station.grownUps, size: GROWN_UPS, name: 'the way for grown-ups' },
        ...[0, 1, 2].map((i) => ({ ...station.pets(i), size: PET, name: `pet ${i}` })),
        { ...station.machine, size: MACHINE, name: 'the arcade machine' },
      ];
      expect(clashes(places), destinations[pick]).toEqual([]);
    }
  });

  test('at Nova Station the crew sit side by side, clear of the machine', () => {
    // The drawings stand out over what answers a touch. How far is in app.css.
    const crew = [0, 1, 2].map((i) => ({ ...station.pets(i), across: 1.24 * PET }));
    const drawn = [...crew, { ...station.machine, across: MACHINE }];
    for (const [i, a] of drawn.entries()) {
      expect(Math.abs(a.x) + a.across / 2).toBeLessThan(layout.width / 2);
      const next = drawn[i + 1];
      if (next)
        expect(next.x - a.x, `${i} and the next`).toBeGreaterThan((a.across + next.across) / 2);
    }
  });

  test('a place far off is in the middle of the window', () => {
    // A scene seen at a third of its size, whose own middle is not at zero.
    const [spot, middle] = [station.window, layout.system.middle];
    const from = aimed(spot, middle, 0.35);
    expect(from.x + middle.x * 0.35).toBeCloseTo(spot.x);
    expect(from.y + middle.y * 0.35).toBeCloseTo(spot.y);
  });

  test('outside the star no two buttons touch, even when the egg swells', () => {
    const ships = pilots.map((pilot) => ({ ...badges[pilot], size: BADGE, name: pilot }));
    const outside = [
      ...[...corners, ...ships],
      ...[
        { ...egg, size: EGG * 1.3 * 0.85, name: 'egg' },
        { ...atlas, size: ATLAS, name: 'atlas' },
        { ...leave, size: CORNER, name: 'leave' },
      ],
    ];
    expect(clashes(outside)).toEqual([]);
    // While their badges wait for them, the ships are not there.
    const awards = pilots.map((pilot) => ({ ...layout.awards[pilot], size: AWARD, name: pilot }));
    expect(
      clashes([
        ...awards,
        ...outside.filter(({ name }) => !ships.some((ship) => ship.name === name)),
      ]),
    ).toEqual([]);
    expect(clashes([...corners, { ...back, size: ATLAS, name: 'back' }])).toEqual([]);
  });

  test('the words at the bottom fit between what is beside them', () => {
    // The plate behind the words is a little wider than they are.
    const half = (words: number) => words / 2 + 0.03;
    const low = -layout.height / 2 + 0.13;
    const beside = [
      { spot: layout.whole.fuse, size: FUSE, words: layout.caption.alone },
      { spot: layout.back, size: CORNER, words: layout.caption.alone },
      { spot: layout.nearer, size: CORNER, words: layout.caption.alone },
      { spot: badges.grant, size: BADGE, words: layout.caption.badges },
    ];
    for (const { spot, size, words } of beside) {
      const above = spot.y - size / 2 > low;
      expect(above || Math.abs(spot.x) - size / 2 > half(words)).toBe(true);
    }
    expect(half(layout.caption.alone)).toBeLessThan(layout.width / 2);
  });

  test('at Jupiter no two buttons touch, and every bell hangs clear of the planet', () => {
    const always = [...corners, { ...leave, size: CORNER, name: 'leave' }];
    const ships = pilots.map((pilot) => ({ ...badges[pilot], size: BADGE, name: pilot }));
    expect(clashes([...always, ...ships])).toEqual([]);
    for (const { places, bells } of ringLevels.flat()) {
      const hanging = Array.from({ length: places }, (_, place) => ({
        ...bellSpot(orbit, places, place),
        ...{ size: LOADED, name: `bell ${place}` },
      }));
      const tray = bells.map((bell, i) => ({
        ...layout.whole.tray(i, bells.length),
        ...{ size: PIECE, name: `add ${bell}` },
      }));
      const io = { ...layout.whole.fuse, size: FUSE, name: 'Io' };
      expect(clashes([...always, ...hanging, ...tray, io])).toEqual([]);
      for (const { x, y } of hanging) {
        const apart = Math.hypot(x - orbit.middle.x, y - orbit.middle.y);
        expect(apart).toBeGreaterThan(orbit.planet + 0.05);
      }
    }
  });

  test('Io goes the way it really does, and comes nearest in front', () => {
    const [front, soon] = [onOrbit(orbit, 6, -1 / 6), onOrbit(orbit, 6, -1 / 6 + 0.05)];
    expect(front.z).toBeGreaterThan(0);
    expect(front.y).toBeLessThan(orbit.middle.y);
    expect(soon.x).toBeGreaterThan(front.x);
    // A circle, seen at a slant: every point is equally far from the middle.
    for (const turn of [0, 0.2, 0.4, 0.7]) {
      const { x, y, z } = onOrbit(orbit, 8, turn);
      const far = Math.hypot(x - orbit.middle.x, y - orbit.middle.y, z);
      expect(far).toBeCloseTo(orbit.across);
    }
  });

  test('at TRAPPIST-1 no two buttons touch, and everything fits', () => {
    const star = { ...system.middle, size: FUSE, name: 'star' };
    const always = [...corners, { ...leave, size: CORNER, name: 'leave' }, star];
    const ships = pilots.map((pilot) => ({ ...badges[pilot], size: BADGE, name: pilot }));
    expect(clashes([...always, ...ships])).toEqual([]);
    for (const count of new Set(lapsLevels.hayes.flat().map(({ every }) => every.length))) {
      const worlds = Array.from({ length: count }, (_, i) => [
        { ...layout.give(i, count), size: PIECE, name: `give ${i}` },
        { ...layout.less(i, count), size: PIECE, name: `less ${i}` },
      ]).flat();
      expect(clashes([...always, ...worlds])).toEqual([]);
      for (const { y } of worlds) expect(y + PIECE / 2).toBeLessThan(line.numbers - 0.015);
    }
    // The line of beats lies between the orbits and the buttons, and does not run off the side.
    expect(line.start + BEATS * line.step + 0.02).toBeLessThan(layout.width / 2);
    expect(line.start - 0.05).toBeGreaterThan(-layout.width / 2);
    expect(line.middle + 1.5 * line.lane).toBeLessThan(system.middle.y - system.down + 0.01);
    expect(line.middle - line.lane).toBeGreaterThan(line.numbers + 0.02);
  });

  test('at Mars no two buttons touch, and the ruler fits between them', () => {
    const { arrow, climb, globe, land, smallGlobe } = layout;
    const always = [...corners, { ...leave, size: CORNER, name: 'leave' }];
    const ships = pilots.map((pilot) => ({ ...badges[pilot], size: BADGE, name: pilot }));
    expect(clashes([...always, ...ships])).toEqual([]);
    for (const { x, y } of ships) {
      expect(Math.hypot(x - globe.x, y - globe.y)).toBeGreaterThan(globe.radius + BADGE / 2);
    }
    for (const tens of [false, true]) {
      const arrows = arrowsFor(tens).map((by, i, all) => ({
        ...arrow(i, all.length),
        ...{ size: PIECE, name: `${by}` },
      }));
      const fly = { ...layout.whole.fuse, size: FUSE, name: 'fly' };
      const set = { ...climb, size: 0.15, name: 'what he set' };
      const small = { ...smallGlobe, size: 2 * smallGlobe.radius, name: 'globe' };
      expect(clashes([...always, ...arrows, fly, set, small])).toEqual([]);
    }
    for (const name of placeNames) {
      const { low, high } = RULERS[name];
      const top = land.foot + (high - low) * scalesOf(marsPlaces[name], land.width).tall;
      expect(top + 0.02, name).toBeLessThan(radio.y - CORNER / 2);
    }
    expect(land.foot - 0.02).toBeGreaterThan(climb.y + PIECE / 2);
    expect(land.ruler - 0.1).toBeGreaterThan(-layout.width / 2);
  });

  test('at the lost pod no two buttons touch, and what is drawn stays clear of them', () => {
    const { pod, podAside, asked, answer, offer } = layout;
    const always = [...corners, { ...leave, size: CORNER, name: 'leave' }];
    const ships = pilots.map((pilot) => ({ ...badges[pilot], size: BADGE, name: pilot }));
    expect(clashes([...always, ...ships, { ...pod, size: 2 * pod.radius, name: 'pod' }])).toEqual(
      [],
    );
    for (const count of new Set(soundLevels.hayes.flat().map(({ choices }) => choices.length))) {
      const things = Array.from({ length: count }, (_, i) => ({
        ...offer(i, count),
        ...{ size: THING, name: `thing ${i}` },
      }));
      const drawn = [
        { ...podAside, size: 2 * pod.radius * 0.84, name: 'pod' },
        { ...asked, size: THING, name: 'its word' },
        { ...answer, size: THING, name: 'his answer' },
      ];
      expect(clashes([...always, ...things, ...drawn])).toEqual([]);
      // The two words are written below their pictures.
      for (const { y } of things) expect(y + THING / 2).toBeLessThan(asked.y - THING / 2 - 0.065);
      // And the crew's words below everything.
      for (const { y } of things) expect(y - THING / 2).toBeGreaterThan(-layout.height / 2 + 0.13);
    }
  });

  test('at Nova Blaster no two rocks can touch, and none comes near another button', () => {
    const { rock, mice, sum } = layout.blaster;
    const always = [...corners, { ...leave, size: CORNER, name: 'leave' }];
    const ships = pilots.map((pilot) => ({ ...badges[pilot], size: BADGE, name: pilot }));
    expect(clashes([...always, ...ships])).toEqual([]);
    const lanes = Array.from({ length: LANES }, (_, i) => i);
    // Wherever they sway to.
    for (const up of [-SWAY.up, SWAY.up]) {
      for (const side of [-SWAY.side, SWAY.side]) {
        const rocks = lanes.map((i) => ({
          ...{ x: rock(i).x + side, y: rock(i).y + up },
          ...{ size: ROCK, name: `rock ${i}` },
        }));
        expect(clashes([...always, ...rocks])).toEqual([]);
      }
    }
    for (const i of lanes) {
      expect(rock(i).y + SWAY.up + ROCK / 2).toBeLessThan(mice.y - 0.06);
      expect(rock(i).y - SWAY.up - ROCK / 2).toBeGreaterThan(sum.y + PLATE / 2);
    }
    // Below the rocks is his sum, below that the ship, and nothing covers either.
    const ship = shipBox(layout, true);
    expect(sum.x).toBe(ship.x);
    expect(sum.y - PLATE / 2).toBeGreaterThan(ship.top - 0.005);
    expect(ship.bottom).toBeGreaterThan(-layout.height / 2);
    const { arcade } = layout.caption;
    if (arcade) expect(arcade.left + arcade.width + 0.03).toBeLessThan(ship.x - ship.half);
    else expect(ship.bottom).toBeGreaterThan(-layout.height / 2 + 0.13);
  });

  test('no planet touches the next one on the starting line, or the star', () => {
    for (const [worlds, size] of [
      [[...trappistInner, ...trappist], PLANET.all],
      [trappist, PLANET.few],
    ] as const) {
      let edge = system.middle.x + system.planet;
      for (const { days, radius } of worlds) {
        const { x } = onLine(orbitOf(system, days), 0);
        expect(x - radius * size).toBeGreaterThan(edge);
        edge = x + radius * size;
      }
    }
  });

  test('at our Sun no two buttons touch, and the orbits stay clear of them', () => {
    const { space, thing, nearer, farther, pause, putBack } = layout;
    const buttons = [
      ...corners,
      { ...leave, size: CORNER, name: 'leave' },
      ...things.map((name, i) => ({ ...thing(i), size: PIECE, name })),
      { ...nearer, size: CORNER, name: 'nearer' },
      { ...farther, size: CORNER, name: 'farther' },
      { ...pause, size: CORNER, name: 'pause' },
      { ...putBack, size: CORNER, name: 'put back' },
    ];
    expect(clashes(buttons)).toEqual([]);
    const lowest = space.middle.y - space.across * space.flat;
    for (const { y } of things.map((_, i) => thing(i))) {
      expect(y + PIECE / 2).toBeLessThan(lowest + 0.005);
    }
    for (const { x, y } of [layout.date, ...things.map((_, i) => layout.found(i))]) {
      expect(Math.abs(y)).toBeLessThan(layout.height / 2 - 0.03);
      expect(x).toBeLessThan(music.x - CORNER / 2 - 0.02);
      expect(x).toBeGreaterThan(leave.x + CORNER / 2 + 0.02);
    }
  });

  /** A child may press Add far too many times, so look at each forge as full as it can get. */
  test('in the star no two buttons touch, however full a forge is', () => {
    for (const problem of problems) {
      const name = `${problem.goal} from ${problem.start.length}`;
      const buttons = [...corners, { ...out, size: CORNER, name: 'out' }];
      expect(clashes([...buttons, ...buttonsOf(problem, false, 'hayes')]), name).toEqual([]);
    }
    for (const level of [0, 8]) {
      const shared = sharedFusion({ counting: level, nuclei: level });
      const both = pilots.flatMap((pilot) => buttonsOf(shared[pilotSkill[pilot]], true, pilot));
      const buttons = [...corners, { ...outTogether, size: CORNER, name: 'out' }];
      expect(clashes([...buttons, ...both])).toEqual([]);
    }
  });

  test('the pieces stay below the goal and clear of what was there', () => {
    for (const problem of problems) {
      const board = boardFor(layout, 'hayes', false, problem);
      const had = problem.start.length;
      const name = `${problem.goal} from ${had}`;
      const count = had + roomFor(problem);
      for (let i = had; i < count; i++) {
        const mine = board.place(i, count);
        expect(mine.y + FORGE_STEP / 2, name).toBeLessThan(board.goal.y - DOTS_BELOW + 0.04);
        for (let j = 0; j < had; j++) {
          const there = board.place(j, count);
          expect(Math.hypot(mine.x - there.x, mine.y - there.y), name).toBeGreaterThan(0.12);
        }
      }
    }
  });
});
