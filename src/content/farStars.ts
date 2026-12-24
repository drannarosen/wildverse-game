import { orion, type SkyStar, sky } from './orion';

/**
 * Read orionFaint.bin: stars from Gaia (ESA/Gaia/DPAC) by way of art/sky/gaia.py, where its form is
 * described.
 */
export function readFaint(file: ArrayBuffer): (SkyStar & { colorIndex: number })[] {
  const view = new DataView(file);
  const value = (star: number, column: number) => view.getInt16(star * 8 + column * 2, true) / 100;
  return Array.from({ length: file.byteLength / 8 }, (_, i) => ({
    x: value(i, 0),
    y: value(i, 1),
    magnitude: value(i, 2),
    colorIndex: value(i, 3),
  }));
}

const seven = orion.flatMap(({ hr }) => sky.get(hr) ?? []);
/** So close to one of the seven, in degrees, that it is a companion or hidden in the glare. */
const GLARE = 0.1;

/**
 * Everything else in that part of the sky, down to eighth magnitude. The faint ones come in a file
 * of their own, because there are so many.
 */
export const farStars = (faint: SkyStar[]): SkyStar[] =>
  [...sky.values(), ...faint].filter(({ x, y }) =>
    seven.every((star) => Math.hypot(star.x - x, star.y - y) > GLARE),
  );
