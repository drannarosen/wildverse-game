import { seededRandom } from '../game/random';
import type { Layout, Spot } from './layout';

/**
 * How an asteroid of Nova Blaster moves: it comes at us out of the deep, slows down in front of the
 * ship, and hangs there, swaying and tumbling. Slow enough for a finger, and always in its own lane.
 * Lengths are in layout units, and z is toward us.
 */
export type Path = {
  /** When it came, by the clock of the picture, in seconds. */
  born: number;
  lane: number;
  /** Seconds for one sway up and down, and one to the side, and where in them it begins. */
  sway: [number, number];
  phase: [number, number];
  /** The axis it tumbles about, and how fast, in radians a second. */
  axis: [number, number, number];
  spin: number;
  /** Beside the others, how large it is drawn. */
  size: number;
};

/** The size that answers a finger. The rock is drawn a little smaller. */
export const ROCK = 0.185;
/** Seconds until it has come. */
export const COMING = 1.5;
/** How far away it begins, and how far it sways up and to the side. */
const DEEP = 9;
export const SWAY = { up: 0.022, side: 0.008 };

/** From the camera to the rocks, for a field of view of 40 degrees. */
export const VIEW = 40;
export const cameraFrom = (height: number) => height / 2 / Math.tan((VIEW * Math.PI) / 360);

export function pathOf(id: number, lane: number, born: number): Path {
  const random = seededRandom(id * 7919 + lane);
  const [a, b] = [random() * 2 * Math.PI, 2 * random() - 1];
  const flat = Math.sqrt(1 - b * b);
  return {
    ...{ born, lane },
    sway: [8 + 4 * random(), 10 + 5 * random()],
    phase: [random() * 2 * Math.PI, random() * 2 * Math.PI],
    axis: [flat * Math.cos(a), b, flat * Math.sin(a)],
    spin: 0.16 + 0.2 * random(),
    size: 0.92 + 0.1 * random(),
  };
}

export type Place = Spot & { z: number };

/** Where it is. It only stops being far away: on the screen it stays where it will be. */
export function rockAt(path: Path, now: number, layout: Layout): Place {
  const { lane, sway, phase, born } = path;
  const home = layout.blaster.rock(lane);
  const age = Math.max(now - born, 0);
  const sine = (i: 0 | 1) => Math.sin((2 * Math.PI * now) / sway[i] + phase[i]);
  const x = home.x + SWAY.side * sine(1);
  const y = home.y + SWAY.up * sine(0);
  const left = Math.max(1 - age / COMING, 0) ** 3;
  const z = -DEEP * left;
  const farther = 1 - z / cameraFrom(layout.height);
  return { x: x * farther, y: y * farther, z };
}

/** Before a game the ship is large, and in the middle. */
export const shipSpot = (layout: Layout, playing: boolean): Spot & { size: number } => {
  if (playing) return { ...layout.blaster.gun, size: layout.blaster.ship };
  const upright = layout.height > layout.width;
  return { x: 0, y: upright ? -0.09 : -0.135, size: upright ? 0.39 : 0.35 };
};

/** How far its drawing reaches: its ears above, its engines below, and its guns at the sides. */
export const shipBox = (layout: Layout, playing: boolean) => {
  const { x, y, size } = shipSpot(layout, playing);
  return { x, y, top: y + 0.73 * size, bottom: y - 0.55 * size, half: 0.8 * size };
};

export type Touched = 'ship' | 'mice' | 'sky';
/** What a finger has found that came down beside the rocks and the buttons. */
export function touchedAt({ x, y }: Spot, layout: Layout, playing: boolean): Touched {
  const ship = shipBox(layout, playing);
  if (Math.abs(x - ship.x) < ship.half && y > ship.bottom && y < ship.top) return 'ship';
  const { mice } = layout.blaster;
  if (playing && Math.abs(x - mice.x) < 0.32 && Math.abs(y - mice.y) < 0.11) return 'mice';
  return 'sky';
}

/** With less motion asked for, it is there at once and hangs still. */
export const rockStill = ({ lane }: Path, layout: Layout): Place => ({
  ...layout.blaster.rock(lane),
  z: 0,
});

/** Where this is seen on the screen, and how large something there looks beside its real size. */
export function seenAt({ x, y, z }: Place, height: number): Spot & { size: number } {
  const size = 1 / (1 - z / cameraFrom(height));
  return { x: x * size, y: y * size, size };
}
