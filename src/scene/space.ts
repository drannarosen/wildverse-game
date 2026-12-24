import { AU, DAY } from '../content/solarSystem';
import { middleOf, type Sandbox, type Thing } from '../game/sandbox';
import type { Spot } from './layout';

/**
 * How the solar system is put on the screen. We look at the planets' plane from its north side,
 * at a slant, so a circle looks like an ellipse. Lengths in space are in astronomical units,
 * from the middle; lengths on the screen are in the layout's own units.
 */
export type Space = {
  middle: Spot;
  /** Half the width that the orbits of a view may take. */
  across: number;
  /** How much a circle is flattened: the sine of our height above the plane. */
  flat: number;
};
type Place = { x: number; y: number; z: number };

/** The three distances to look from: out to Mars, out to Saturn, and out to Neptune. */
export const views = [{ reach: 1.7 }, { reach: 10.3 }, { reach: 31 }] as const;
export const scaleOf = ({ across }: Space, view: number) => across / (views[view]?.reach ?? 1);

/** The scale that the days, sizes and arrows below are chosen for. */
const NEAR = 0.294;
/** Kepler's third law, so that every view moves alike: time goes as distance to the 3/2. */
const kepler = (scale: number) => (NEAR / scale) ** 1.5;
export const daysPerSecond = (scale: number) => 20 * kepler(scale);
/** An arrow shows how far a world would fly in this many days, if nothing pulled on it. */
export const reachDays = (scale: number) => 30 * kepler(scale);

/** Deeper than this, everything is drawn as if it were here, so nothing reaches the camera. */
const DEEPEST = 0.5;

/** Where a place in space is on the screen, and how far it is toward us. */
export function toScreen({ middle, flat }: Space, scale: number, { x, y, z }: Place) {
  const slant = Math.sqrt(1 - flat * flat);
  return {
    x: middle.x + x * scale,
    y: middle.y + (y * flat + z * slant) * scale,
    z: DEEPEST * Math.tanh(((z * flat - y * slant) * scale) / DEEPEST),
  };
}

/**
 * The Moon is really so close to Earth that the two would be drawn as one. Its distance is
 * stretched, more for a short one than for a long one, so that it stays outside.
 */
const MOON = 0.00257;
const stretched = (apart: number) => apart + 0.2 * (1 - Math.exp(-apart / MOON));

/** Where everything is now, in astronomical units from the middle, and where to show it. */
export function placesOf(sandbox: Sandbox): (Place & { shown: Place })[] {
  const { position: p } = sandbox.system;
  const middle = middleOf(sandbox);
  const places = sandbox.bodies.map(
    (_, i): Place => ({
      x: ((p[3 * i] ?? 0) - middle.x) / AU,
      y: ((p[3 * i + 1] ?? 0) - middle.y) / AU,
      z: ((p[3 * i + 2] ?? 0) - middle.z) / AU,
    }),
  );
  const earth = places[sandbox.bodies.findIndex(({ name }) => name === 'Earth')];
  return places.map((place, i) => {
    if (sandbox.bodies[i]?.name !== 'Moon' || !earth) return { ...place, shown: place };
    const [x, y, z] = [place.x - earth.x, place.y - earth.y, place.z - earth.z];
    const by = stretched(Math.hypot(x, y, z)) / Math.hypot(x, y, z);
    return { ...place, shown: { x: earth.x + x * by, y: earth.y + y * by, z: earth.z + z * by } };
  });
}

/** The place in the planets' plane that is under this spot. */
export const toPlane = ({ middle, flat }: Space, scale: number, spot: Spot) => ({
  x: (spot.x - middle.x) / scale,
  y: (spot.y - middle.y) / (scale * flat),
});

/** Earth's radius in cm, and how large Earth and the Sun are drawn in the nearest view. */
const EARTH = 6.371e8;
const EARTH_DRAWN = 0.016;
const SUN = 6.957e10;
const SUN_DRAWN = 0.046;

/**
 * How large to draw something of this radius in cm. True sizes would be far too small to see, so
 * a planet ten times as wide is drawn only twice as wide, and all of them shrink a little as we
 * look from farther away.
 */
export function drawnSize(radius: number, star: boolean, scale: number): number {
  const size = star
    ? SUN_DRAWN * (radius / SUN)
    : Math.min(EARTH_DRAWN * (radius / EARTH) ** 0.3, SUN_DRAWN * 0.8);
  return size * (scale / NEAR) ** 0.3;
}

/**
 * What is this close to the Sun on the screen is lost in its light, as Mercury is for us when we
 * look from far away. From 0, gone, to 1.
 */
export function nearSun(away: number, scale: number): number {
  const part = (away / drawnSize(SUN, true, scale) - 0.95) / 0.8;
  const p = Math.min(Math.max(part, 0), 1);
  return p * p * (3 - 2 * p);
}

/** A world about to be thrown: where it is, and where the arrow points, both in the plane. */
export type Hand = { thing: Thing; at: Spot; to: Spot | null };

/** The speed that its arrow stands for, in km/s. */
export function speedOf({ at, to }: Hand, scale: number): Spot {
  if (!to) return { x: 0, y: 0 };
  const perDay = AU / 1e5 / DAY / reachDays(scale);
  return { x: (to.x - at.x) * perDay, y: (to.y - at.y) * perDay };
}
