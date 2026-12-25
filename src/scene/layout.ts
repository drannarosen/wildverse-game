import type { MarsPlace } from '../content/marsPlaces';
import { orbitSize } from '../content/worlds';
import { hasTen, type Problem } from '../game/forge';
import type { PilotId } from '../game/mission';
import type { Space } from './space';

/**
 * Where things sit on the screen, shared by the 3D scene, which draws them, and the page's
 * buttons, which receive the touches. The middle of the screen is (0, 0) and up is positive.
 * There are two layouts, for a screen on its side and for one held upright. One unit is as large
 * as the layout allows on this screen.
 */
export type Spot = { x: number; y: number };
export const at = ({ x, y }: Spot, z = 0): [number, number, number] => [x, y, z];

/** Touch sizes. On an 11-inch iPad 0.147 is 2 cm upright, and 2.3 cm on its side. */
export const PIECE = 0.15;
export const FUSE = 0.17;
export const BADGE = 0.2;
/** A badge before he has pinned it on. */
export const AWARD = 0.36;
export const EGG = 0.27;
export const CORNER = 0.15;
/** What he can send to the lost pod. Large, because he looks at it to know what it is. */
export const THING = 0.24;
export const ATLAS = 0.17;
/** A globe over the star table at Nova Station, and Nova's pick, which is larger. */
export const GLOBE = 0.15;
export const PICK = 0.2;
/** Orion on the wall there, with the stars they have woken. */
export const WALL_ORION = 0.16;
/** The egg in its nest. It looks smaller than the part that answers. */
export const HOME_EGG = 0.15;
/** Whose badge it is, beside the table. */
export const PILOT = 0.16;
/** The way for grown-ups is this wide. It is meant for a grown-up's finger. */
export const GROWN_UPS = 0.2;
/** One of the pets at Nova Station. Each looks a little larger than the part that answers. */
export const PET = 0.21;
/** How high the plates of a sum are, in Nova Blaster. */
export const PLATE = 0.096;
/** The arcade machine beside them. */
export const MACHINE = 0.2;
/** Our Moon looks smaller than this. */
export const MOON = 0.16;
/** How far a bell hangs below the orbit. */
export const HANG = 0.045;

/**
 * The radius of a planet as large as Earth, on its orbit round TRAPPIST-1: when all seven are
 * there, and when only those of a puzzle are, with more room between them.
 */
export const PLANET = { all: 0.0145, few: 0.022 };

export const FORGE_STEP = 0.155;
/** How much of its step a loaded piece answers to. */
export const LOADED = FORGE_STEP * 0.95;
/** A ten that is there from the start is smaller, since nobody has to touch it. */
export const TEN_STEP = 0.08;
/** How far below the goal its dots are. */
export const DOTS_BELOW = 0.105;
const TRAY_STEP = 0.165;

/** Where one pilot's forge puts everything. */
export type Board = {
  goal: Spot;
  /** Where a finished nucleus rests. */
  middle: Spot;
  /** Where it says how many more, or how many too many. */
  answer: Spot;
  tray: (index: number, count: number) => Spot;
  fuse: Spot;
  /** Full rows, so a number can be seen as well as counted. */
  place: (index: number, count: number) => Spot;
};

/** Io's orbit round Jupiter, seen from north of it, so a circle looks like an ellipse. */
export type Orbit = {
  middle: Spot;
  /** Half its width and half its height. */
  across: number;
  down: number;
  /** Jupiter's radius. The real orbit is six times as wide as Jupiter, too wide for a screen. */
  planet: number;
};

export type Layout = {
  /** The units this layout needs across and down. */
  width: number;
  height: number;
  /** One problem on the whole screen, with a ten that was there kept apart. */
  whole: Board;
  withTen: Board;
  /** Half a screen for each brother. */
  halves: Record<PilotId, Board>;
  badges: Record<PilotId, Spot>;
  /** Where their badges wait to be pinned on. */
  awards: Record<PilotId, Spot>;
  egg: Spot;
  radio: Spot;
  music: Spot;
  /** The button that opens the atlas, and the one in the atlas that goes back. */
  atlas: Spot;
  back: Spot;
  atlasTitle: Spot;
  station: Station;
  /** The button in each place that goes back to Nova Station. */
  leave: Spot;
  /** The way out of the star: with one brother in it, and with both. */
  out: Spot;
  outTogether: Spot;
  orbit: Orbit;
  /** Jupiter's next two moons, only to be looked at. */
  farMoons: Record<'europa' | 'ganymede', Spot & { radius: number }>;
  /** The widest of the orbits of TRAPPIST-1's planets. */
  system: Orbit;
  line: BeatLine;
  /** Each world's button that gives it a lap, and the one that takes a lap back. */
  give: (index: number, count: number) => Spot;
  less: (index: number, count: number) => Spot;
  /** How the screen of Nova Blaster is laid out. */
  blaster: Arcade;
  /** How the planets of our Sun are laid out. */
  space: Space;
  /** The lost pod while nobody plays, and aside while somebody does. */
  pod: Spot & { radius: number };
  podAside: Spot;
  /** Beside it: the thing it calls out, the place for his answer, and what he can answer. */
  asked: Spot;
  answer: Spot;
  offer: (index: number, count: number) => Spot;
  /** Mars while nobody is playing, and in a corner while somebody is. */
  globe: Spot & { radius: number };
  smallGlobe: Spot & { radius: number };
  /** The piece of its ground: its left edge and width, and where the ruler and its lowest mark are. */
  land: { left: number; width: number; ruler: number; foot: number };
  /** The arrows, down on the left and up on the right, and how far he has set the ship to go. */
  arrow: (index: number, count: number) => Spot;
  climb: Spot;
  /** What can be thrown, and the four buttons at the sides. */
  thing: (index: number) => Spot;
  nearer: Spot;
  farther: Spot;
  pause: Spot;
  putBack: Spot;
  /** The date, and the three small pictures of what they have found. */
  date: Spot;
  found: (index: number) => Spot;
  /** How wide the words at the bottom may be: between the pilots' badges, and without them. */
  caption: {
    badges: number;
    alone: number;
    /** Beside the ship of Nova Blaster, if there is no room below it. */
    arcade?: { left: number; width: number };
  };
};

/** The deck of Nova Station. Its room is one picture, made by art/deck. */
export type Station = {
  /** How wide and high that picture is, with its middle in the middle of the screen. */
  room: { width: number; height: number };
  /** The middle of its window, and half the width and height of the glass. */
  window: Spot & { across: number; up: number };
  /** The picture of Earth, the Moon and the stars behind it: its middle, width and height. */
  sky: Spot & { width: number; height: number };
  /** The outline of the star table, which stands before the crew: an ellipse. */
  table: { y: number; across: number; up: number };
  /** The globes over it, in the order of `destinations`. */
  globe: (index: number) => Spot;
  /** Nova's pick floats this much higher than the others, clear of the words. */
  lift: number;
  /** The pets on the window seat: Sophie, Nova in the middle, and Darcy. */
  pets: (index: number) => Spot;
  pilots: Record<PilotId, Spot>;
  /** Nova Blaster, and the cheese that is won there, between its ears. */
  machine: Spot;
  cheese: Spot;
  orion: Spot;
  /** The egg in its nest, and how high it is drawn. */
  egg: Spot & { drawn: number };
  /** The way for grown-ups. It is as wide as `GROWN_UPS`, and a third as high. */
  grownUps: Spot;
  /** How wide the words may be, between the badges. */
  caption: number;
};

/**
 * Our Moon always stands here in the picture of the sky, by station.ts: so far from its middle, in
 * heights of the picture.
 */
export const moonIn = ({ x, y, height }: Station['sky']): Spot => ({
  x: x + 0.181 * height,
  y: y + 0.382 * height,
});
/** And the edge of Earth is this far below its middle, half way across. */
export const EARTH_EDGE = 0.002;

/** The screen of Nova Blaster: mice above, asteroids in seven lanes, and the ship below. */
export type Arcade = {
  /** Where the asteroid of each lane hangs: high and low in turn, so that there is room for all. */
  rock: (index: number) => Spot;
  /** The ship with the gold number, the sum above it, and the points. */
  gun: Spot;
  /** How large the ship is drawn: about the distance between its guns, and a little more. */
  ship: number;
  sum: Spot;
  points: Spot;
  /** The middle of the row of mice. */
  mice: Spot;
};

/** The line of beats, with a lane for each world's laps and the numbers below. */
export type BeatLine = {
  /** Where beat 0 is, and how far it is to the next. */
  start: number;
  step: number;
  /** The middle of the lanes, how far apart they are, and the numbers. */
  middle: number;
  lane: number;
  numbers: number;
};

const rowsOf =
  (perRow: number, middle: Spot, step = FORGE_STEP): Board['place'] =>
  (index, count) => {
    const rows = Math.ceil(count / perRow);
    const columns = Math.min(count, perRow);
    return {
      x: middle.x + ((index % perRow) - (columns - 1) / 2) * step,
      y: middle.y + ((rows - 1) / 2 - Math.floor(index / perRow)) * step,
    };
  };

/** Ten as two rows of five, and what he adds in rows of its own. */
const tenAnd = (ten: Spot, more: Spot): Board['place'] => {
  const [tens, others] = [rowsOf(5, ten, TEN_STEP), rowsOf(5, more)];
  return (index, count) => (index < 10 ? tens(index, 10) : others(index - 10, count - 10));
};

/** Down on the left and up on the right of what he has set, as on a line of numbers. */
export const arrowsFor = (tens: boolean) =>
  tens ? ([-10, -1, 1, 10] as const) : ([-1, 1] as const);
const arrowsAt =
  ({ x, y }: Spot): Layout['arrow'] =>
  (index, count) => {
    const from = index - (count - 1) / 2;
    return { x: x + from * 0.16 + Math.sign(from) * 0.08, y };
  };

const wideWhole: Board = {
  goal: { x: 0, y: 0.37 },
  middle: { x: 0, y: 0.05 },
  answer: { x: 0, y: -0.17 },
  tray: (index, count) => ({
    x: (index - (count - 1) / 2) * TRAY_STEP - (count > 5 ? 0.09 : 0),
    y: -0.33,
  }),
  fuse: { x: 0.58, y: -0.33 },
  place: rowsOf(5, { x: 0, y: 0.05 }),
};

/** Rows of four, because four hydrogens make one helium. */
const wideHalf = (x: number): Board => ({
  goal: { x, y: 0.36 },
  middle: { x, y: 0.05 },
  answer: { x, y: -0.17 },
  tray: () => ({ x: x - 0.11, y: -0.33 }),
  fuse: { x: x + 0.11, y: -0.33 },
  place: rowsOf(4, { x, y: 0.05 }),
});

export const wide: Layout = {
  width: 1.36,
  height: 1,
  whole: wideWhole,
  withTen: { ...wideWhole, place: tenAnd({ x: -0.44, y: 0.05 }, { x: 0.18, y: 0.05 }) },
  halves: { hayes: wideHalf(-0.34), grant: wideHalf(0.34) },
  badges: { hayes: { x: -0.5, y: -0.3 }, grant: { x: 0.5, y: -0.3 } },
  awards: { hayes: { x: -0.2, y: -0.1 }, grant: { x: 0.2, y: -0.1 } },
  // Low enough that it stays clear of the music button when it swells.
  egg: { x: 0.5, y: 0.06 },
  radio: { x: -0.58, y: 0.37 },
  music: { x: 0.58, y: 0.37 },
  atlas: { x: -0.58, y: 0.12 },
  back: { x: -0.58, y: -0.33 },
  atlasTitle: { x: 0, y: 0.41 },
  station: {
    room: { width: 2, height: 1 },
    window: { x: 0, y: 0.2, across: 0.425, up: 0.23 },
    sky: { x: 0, y: 0.106, width: 0.96, height: 0.7 },
    table: { y: -0.42, across: 0.53, up: 0.1885 },
    globe: (index) => ({ x: (index - 2.5) * 0.18, y: -0.352 + 0.2 * ((index - 2.5) * 0.18) ** 2 }),
    lift: 0.016,
    pets: (index) => ({ x: [-0.335, 0, 0.32][index] ?? 0, y: index === 1 ? -0.11 : -0.122 }),
    pilots: { hayes: { x: -0.6, y: -0.42 }, grant: { x: 0.6, y: -0.42 } },
    machine: { x: 0.58, y: -0.05 },
    cheese: { x: 0.604, y: 0.07 },
    orion: { x: -0.6, y: 0.12 },
    egg: { x: -0.604, y: -0.185, drawn: 0.15 },
    grownUps: { x: -0.575, y: 0.4 },
    caption: 0.92,
  },
  leave: { x: -0.39, y: 0.37 },
  out: { x: -0.58, y: 0.205 },
  outTogether: { x: 0, y: 0.37 },
  orbit: { middle: { x: 0, y: 0.09 }, across: 0.54, down: 0.24, planet: 0.21 },
  farMoons: {
    europa: { x: 0.4, y: 0.41, radius: 0.02 },
    ganymede: { x: -0.2, y: 0.42, radius: 0.034 },
  },
  system: { middle: { x: 0, y: 0.18 }, across: 0.5, down: 0.2, planet: 0.05 },
  line: { start: -0.58, step: 0.0495, middle: -0.115, lane: 0.045, numbers: -0.205 },
  give: (index, count) => ({ x: (index - (count - 1) / 2) * 0.36 - 0.08, y: -0.33 }),
  less: (index, count) => ({ x: (index - (count - 1) / 2) * 0.36 + 0.08, y: -0.33 }),
  blaster: {
    // The three high ones stay clear of the buttons in the corners.
    rock: (index) => ({ x: (index - 3) * 0.18, y: index % 2 ? 0.165 : 0.01 }),
    gun: { x: 0, y: -0.358 },
    ship: 0.2,
    sum: { x: 0, y: -0.161 },
    points: { x: 0.4, y: -0.3 },
    mice: { x: 0.09, y: 0.4 },
  },
  space: { middle: { x: 0, y: 0.06 }, across: 0.5, flat: 0.6 },
  pod: { x: 0, y: 0.17, radius: 0.2 },
  podAside: { x: -0.18, y: 0.17 },
  asked: { x: 0.15, y: 0.17 },
  answer: { x: 0.42, y: 0.17 },
  offer: rowsOf(4, { x: 0, y: -0.21 }, 0.28),
  globe: { x: 0, y: 0.08, radius: 0.31 },
  smallGlobe: { x: 0.385, y: 0.37, radius: 0.07 },
  land: { left: -0.5, width: 1.0, ruler: -0.56, foot: -0.12 },
  arrow: arrowsAt({ x: -0.08, y: -0.33 }),
  climb: { x: -0.08, y: -0.33 },
  thing: (index) => ({ x: (index - 1) * 0.17, y: -0.325 }),
  farther: { x: -0.6, y: -0.16 },
  nearer: { x: -0.6, y: -0.33 },
  pause: { x: 0.6, y: -0.16 },
  putBack: { x: 0.6, y: -0.33 },
  date: { x: -0.09, y: 0.45 },
  found: (index) => ({ x: 0.22 + index * 0.095, y: 0.44 }),
  caption: { badges: 0.72, alone: 0.92, arcade: { left: -0.64, width: 0.42 } },
};

const tallWhole: Board = {
  goal: { x: 0, y: 0.54 },
  middle: { x: 0, y: 0.07 },
  answer: { x: 0, y: -0.24 },
  /** One row of up to three pieces, or two rows, beside the Fuse button. */
  tray: (index, count) => {
    const perRow = count > 3 ? Math.ceil(count / 2) : count;
    const middle = { x: count > 1 ? -0.16 : 0, y: -0.42 };
    return rowsOf(perRow, middle, TRAY_STEP)(index, count);
  },
  fuse: { x: 0.4, y: -0.42 },
  place: rowsOf(5, { x: 0, y: 0.07 }),
};

/** Rows of three, because four would make each piece too small to touch. */
const tallHalf = (x: number): Board => ({
  goal: { x, y: 0.5 },
  middle: { x, y: 0.07 },
  answer: { x, y: -0.26 },
  tray: () => ({ x: x - 0.11, y: -0.42 }),
  fuse: { x: x + 0.11, y: -0.42 },
  place: rowsOf(3, { x, y: 0.07 }),
});

export const tall: Layout = {
  width: 1.16,
  height: 1.54,
  whole: tallWhole,
  withTen: { ...tallWhole, place: tenAnd({ x: 0, y: 0.3 }, { x: 0, y: -0.03 }) },
  halves: { hayes: tallHalf(-0.29), grant: tallHalf(0.29) },
  badges: { hayes: { x: -0.36, y: -0.48 }, grant: { x: 0.36, y: -0.48 } },
  awards: { hayes: { x: -0.23, y: -0.04 }, grant: { x: 0.23, y: -0.04 } },
  egg: { x: 0.36, y: 0.39 },
  radio: { x: -0.48, y: 0.67 },
  music: { x: 0.48, y: 0.67 },
  atlas: { x: -0.4, y: 0.42 },
  back: { x: -0.45, y: -0.5 },
  atlasTitle: { x: 0, y: 0.5 },
  station: {
    room: { width: 1.16, height: 1.8 },
    window: { x: 0, y: 0.38, across: 0.43, up: 0.255 },
    sky: { x: 0, y: 0.27, width: 1, height: 0.8 },
    table: { y: -0.622, across: 0.556, up: 0.1855 },
    globe: (index) => ({
      x: (index - 2.5) * 0.178,
      y: -0.53 + 0.12 * ((index - 2.5) * 0.178) ** 2,
    }),
    lift: 0,
    pets: (index) => ({ x: [-0.42, -0.15, 0.115][index] ?? 0, y: index === 1 ? -0.28 : -0.29 }),
    pilots: { hayes: { x: -0.43, y: -0.69 }, grant: { x: 0.43, y: -0.69 } },
    machine: { x: 0.455, y: -0.3 },
    cheese: { x: 0.448, y: -0.195 },
    orion: { x: 0, y: -0.055 },
    egg: { x: -0.433, y: 0, drawn: 0.117 },
    grownUps: { x: -0.47, y: 0.665 },
    caption: 0.6,
  },
  leave: { x: -0.29, y: 0.67 },
  out: { x: -0.48, y: 0.39 },
  outTogether: { x: 0, y: 0.67 },
  orbit: { middle: { x: 0, y: 0.12 }, across: 0.48, down: 0.3, planet: 0.24 },
  farMoons: {
    europa: { x: 0.3, y: 0.55, radius: 0.024 },
    ganymede: { x: -0.08, y: 0.58, radius: 0.04 },
  },
  system: { middle: { x: 0, y: 0.31 }, across: 0.49, down: 0.25, planet: 0.052 },
  line: { start: -0.5, step: 0.0435, middle: -0.075, lane: 0.055, numbers: -0.185 },
  give: (index, count) => ({ x: (index - (count - 1) / 2) * 0.3, y: -0.33 }),
  less: (index, count) => ({ x: (index - (count - 1) / 2) * 0.3, y: -0.49 }),
  blaster: {
    rock: (index) => ({ x: (index - 3) * 0.158, y: index % 2 ? 0.24 : 0.0 }),
    gun: { x: 0, y: -0.49 },
    ship: 0.24,
    sum: { x: 0, y: -0.215 },
    points: { x: 0.36, y: -0.44 },
    mice: { x: 0, y: 0.51 },
  },
  space: { middle: { x: 0, y: 0.13 }, across: 0.5, flat: 0.8 },
  pod: { x: 0, y: 0.3, radius: 0.24 },
  podAside: { x: 0, y: 0.44 },
  asked: { x: -0.15, y: 0.1 },
  answer: { x: 0.15, y: 0.1 },
  offer: (index, count) =>
    rowsOf(count > 3 ? 2 : 3, { x: 0, y: -0.37 }, count > 3 ? 0.28 : 0.3)(index, count),
  globe: { x: 0, y: 0.14, radius: 0.4 },
  smallGlobe: { x: 0.1, y: 0.58, radius: 0.13 },
  land: { left: -0.42, width: 0.86, ruler: -0.47, foot: -0.03 },
  arrow: arrowsAt({ x: -0.165, y: -0.42 }),
  climb: { x: -0.165, y: -0.42 },
  thing: (index) => ({ x: (index - 1) * 0.17, y: -0.45 }),
  farther: { x: -0.48, y: -0.33 },
  nearer: { x: -0.48, y: -0.5 },
  pause: { x: 0.48, y: -0.33 },
  putBack: { x: 0.48, y: -0.5 },
  date: { x: 0.09, y: 0.7 },
  found: (index) => ({ x: 0.09 + (index - 1) * 0.1, y: 0.6 }),
  caption: { badges: 1.04, alone: 1.04 },
};

/**
 * Where to put a whole scene that is seen `shrunk`, so that its own middle is on this spot. Then
 * a finger on what is drawn is a finger on its button.
 */
export const aimed = (spot: Spot, middle: Spot, shrunk: number): Spot => ({
  x: spot.x - middle.x * shrunk,
  y: spot.y - middle.y * shrunk,
});

/** One unit as a fraction of the screen's height, if a screen of this shape uses this layout. */
const unitIn = ({ width, height }: Layout, aspect: number) => Math.min(1 / height, aspect / width);

/** Whichever layout makes everything larger. */
export const layoutFor = (aspect: number) =>
  unitIn(tall, aspect) > unitIn(wide, aspect) ? tall : wide;
export const unitOf = (aspect: number) => unitIn(layoutFor(aspect), aspect);

export const boardFor = (layout: Layout, pilot: PilotId, together: boolean, problem: Problem) =>
  together ? layout.halves[pilot] : hasTen(problem) ? layout.withTen : layout.whole;

/** Each pilot's name and colour. The name is always shown too, so colour is never needed. */
export const pilotLook: Record<PilotId, { name: string; color: string }> = {
  hayes: { name: 'Hayes', color: '#6fc3ff' },
  grant: { name: 'Grant', color: '#8df0b2' },
};

/**
 * A point on the orbit, `turn` laps after Io joins it, with how far it is toward us. Seen from the
 * north Io goes counter-clockwise, as it really does: rightward in front and leftward behind.
 * (NASA's Horizons gives its place and speed.) It joins so that the last bells are nearest to us.
 */
export const onOrbit = (orbit: Orbit, places: number, turn: number) =>
  around(orbit, turn + 1 / places);

/** The orbit of one of TRAPPIST-1's planets, drawn to scale beside the others. */
export const orbitOf = (system: Orbit, days: number): Orbit => ({
  ...system,
  across: system.across * orbitSize(days),
  down: system.down * orbitSize(days),
});

/**
 * Where a planet of TRAPPIST-1 is after this many turns. They start on the right, where the
 * orbits are farthest apart. Which way they really go round is not known, only that they agree.
 */
export const onLine = (orbit: Orbit, turn: number) => around(orbit, turn + 1 / 4);

/** So many turns from the point nearest to us. */
function around({ middle, across, down }: Orbit, turn: number) {
  const angle = 2 * Math.PI * turn;
  return {
    x: middle.x + across * Math.sin(angle),
    y: middle.y - down * Math.cos(angle),
    z: Math.sqrt(across ** 2 - down ** 2) * Math.cos(angle),
  };
}

/** The middle of the bell at this place. */
export function bellSpot(orbit: Orbit, places: number, place: number): Spot {
  const { x, y } = onOrbit(orbit, places, (place + 0.5) / places);
  return { x, y: y - HANG };
}

/** How the ground of a place is drawn: units for each km along it, and for each km up. */
export const scalesOf = ({ left, right, taller }: MarsPlace, width: number) => {
  const flat = width / (left + right);
  return { flat, tall: flat * taller };
};
