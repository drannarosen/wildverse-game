import { air } from '../physics/air';
import type { RealSky, Vector } from '../physics/realSky';

const RADIANS = Math.PI / 180;
/** From the middle of Earth to the station, in km: 2,200 km up. */
const HIGH = air.ground + 2200;
/** How far below level the edge of Earth is from there, in degrees. */
export const EDGE = Math.acos(air.ground / HIGH) / RADIANS;
/** How far above that edge the Moon always stands, in degrees. */
export const MOON_ABOVE = 19.4;
/** How far from overhead the Sun was in the view that Anna chose, on 23 December 2026. */
const SUN = 66.85;
/** The satellite's picture of the clouds is good between these latitudes, north and south. */
export const FAR_FROM_POLES = 50;
/** The view turns so far to the left of the Moon, and looks so far above the edge of Earth. */
const LEFT_OF_MOON = 9;
const ABOVE_EDGE = 1.2;
/** Half the height of the view, as a slope: 46 degrees from bottom to top. */
export const TAN = Math.tan(23 * RADIANS);

export type Station = {
  eye: Vector;
  /** Directions of the view, each of length 1. */
  forward: Vector;
  side: Vector;
  top: Vector;
  /** How bright to draw it, as a camera would choose. */
  exposure: number;
  /** Where it is on its circle, in degrees. */
  turn: number;
};

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vector) => a.map((x) => x / Math.hypot(...a)) as Vector;
const sum = (...parts: [number, Vector][]) =>
  [0, 1, 2].map((i) => parts.reduce((all, [k, v]) => all + k * (v[i] as number), 0)) as Vector;

/** East and north on the ground below this direction. */
const compass = (up: Vector) => {
  const east = unit(cross([0, 0, 1], up));
  return { east, north: cross(up, east) };
};

/** The view from above this place, turned towards the Moon. */
const lookFrom = (up: Vector, toMoon: Vector) => {
  const { east, north } = compass(up);
  const azimuth = Math.atan2(dot(toMoon, east), dot(toMoon, north));
  const [across, down] = [azimuth - LEFT_OF_MOON * RADIANS, (ABOVE_EDGE - EDGE) * RADIANS];
  const forward = sum(
    [Math.sin(down), up],
    [Math.sin(across) * Math.cos(down), east],
    [Math.cos(across) * Math.cos(down), north],
  );
  const side = unit(cross(forward, up));
  return { forward, side, top: cross(side, forward) };
};

/**
 * The outline of the ground on the screen. From the station it always has the same shape, whatever
 * is below: each point is so far from the ground right under it, and so far round from the view.
 */
const outline = (across: number) => {
  const down = (ABOVE_EDGE - EDGE) * RADIANS;
  const points: { near: number; far: number; round: number }[] = [];
  const add = (angle: number, round: number) =>
    points.push({ near: Math.cos(angle), far: Math.sin(angle), round });
  /** A place on the screen, or nothing if there is sky. */
  const ground = (x: number, y: number) => {
    // Along the view, to its side, and up from the ground below.
    const way = unit([
      Math.cos(down) - y * TAN * Math.sin(down),
      x * TAN,
      Math.sin(down) + y * TAN * Math.cos(down),
    ]);
    const near = HIGH * way[2];
    const inside = near * near - HIGH ** 2 + air.ground ** 2;
    if (inside < 0) return undefined;
    const flat = Math.hypot(way[0], way[1]) * (-near - Math.sqrt(inside));
    return { angle: Math.asin(flat / air.ground), round: Math.atan2(way[1], way[0]) };
  };
  // Up a side of the screen to the edge of Earth.
  let [last, sky] = [-1, 1];
  for (let i = 0; i < 30; i++) {
    const y = (last + sky) / 2;
    if (ground(across, y)) last = y;
    else sky = y;
  }
  let widest = 0;
  for (let i = 0; i <= 8; i++) {
    const side = ground(across, -1 + ((last + 1) * i) / 8);
    const bottom = ground((across * i) / 8, -1);
    for (const point of [side, bottom]) {
      if (!point) continue;
      add(point.angle, point.round);
      add(point.angle, -point.round);
      widest = Math.max(widest, point.round);
    }
  }
  // And along the edge from one side to the other.
  for (let i = -12; i <= 12; i++) add(EDGE * RADIANS, (widest * i) / 12);
  return points;
};

/**
 * Nova Station goes where the view is best. The places from which the Moon stands at a given
 * height above the edge of Earth are a circle on the globe. On that circle it chooses the place
 * where the Sun is as low as in the view that Anna approved, or as nearly as it can be without
 * looking at a part of Earth that has no picture of its clouds. The screen is `across` times as
 * wide as it is high.
 * With `before` it stays near where it was, so the view never jumps.
 */
export function stationFor(
  { sun, moon }: Pick<RealSky, 'sun' | 'moon'>,
  across: number,
  before?: Station,
): Station {
  const [toSun, toMoon] = [unit(sun), unit(moon)];
  const height = (MOON_ABOVE - EDGE) * RADIANS;
  // From the station the Moon is not quite where it is from the middle of Earth.
  const wide = Math.PI / 2 - height - Math.asin((HIGH / Math.hypot(...moon)) * Math.cos(height));
  const round = compass(toMoon);
  const place = (turn: number) =>
    sum(
      [Math.cos(wide), toMoon],
      [Math.sin(wide) * Math.cos(turn * RADIANS), round.east],
      [Math.sin(wide) * Math.sin(turn * RADIANS), round.north],
    );
  const seen = outline(across);
  /** How good a place is, in degrees: 0 is best. */
  const lack = (turn: number) => {
    const up = place(turn);
    const { east, north } = compass(up);
    const view = Math.atan2(dot(toMoon, east), dot(toMoon, north)) - LEFT_OF_MOON * RADIANS;
    const level = Math.hypot(up[0], up[1]);
    let farthest = 0;
    for (const { near, far, round } of seen) {
      farthest = Math.max(farthest, Math.abs(up[2] * near + level * far * Math.cos(view + round)));
    }
    const beyond = Math.max(Math.asin(farthest) / RADIANS - FAR_FROM_POLES, 0);
    const off = Math.abs(Math.acos(dot(up, toSun)) / RADIANS - SUN);
    // Of two places that are as good, the one nearer the equator.
    return off + 1000 * beyond + 0.01 * Math.abs(Math.asin(up[2]) / RADIANS);
  };
  const search = (middle: number, reach: number, step: number) => {
    let best = middle;
    let least = Number.POSITIVE_INFINITY;
    for (let turn = middle - reach; turn <= middle + reach; turn += step) {
      const now = lack(turn);
      if (now < least) [best, least] = [turn, now];
    }
    return best;
  };
  let turn = before ? search(before.turn, 1, 0.05) : search(0, 180, 1);
  for (const step of [0.05, 0.002, 0.0001]) turn = search(turn, step * 25, step);

  const up = place(turn);
  const low = Math.cos(SUN * RADIANS);
  return {
    eye: sum([HIGH, up]),
    ...lookFrom(up, toMoon),
    exposure: (5.5 * low) / Math.max(dot(up, toSun), low),
    turn,
  };
}
