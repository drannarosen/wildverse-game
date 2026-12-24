import places from './marsPlaces.json';

/**
 * Three pieces of Mars, cut out of NASA's maps by art/mars/mars.py. In each a straight line runs
 * from a summit, or from the lowest place there is, and goes through every whole height on its way.
 * A flag stands on the first ground that is so high, going uphill.
 *
 * Heights are in km above the areoid, which is what Mars has in place of a sea:
 * https://pds-geosciences.wustl.edu/missions/mgs/megdr.html
 */
export const placeNames = ['elysium', 'olympus', 'hellas'] as const;
export type MarsPlaceName = (typeof placeNames)[number];

export type MarsPlace = {
  /** The summit or the lowest place, in degrees north and east, and which way the line runs. */
  lat: number;
  lon: number;
  heading: number;
  /** How far the ground reaches from there, in km, as we look at it across the line. */
  left: number;
  right: number;
  front: number;
  back: number;
  /** Heights are drawn this many times too tall. */
  taller: number;
  /** The lowest and the highest flag, and how far along the line each is, in km to the right. */
  low: number;
  high: number;
  flags: number[];
  /** Its part of the file of heights: rows from back to front. */
  start: number;
  columns: number;
  rows: number;
};
export const marsPlaces: Record<MarsPlaceName, MarsPlace> = places;

export const flagSpot = ({ flags, low }: MarsPlace, height: number) => flags[height - low] ?? 0;

/** Heights in metres. */
export const readGround = (file: ArrayBuffer, { start, columns, rows }: MarsPlace) =>
  new Int16Array(file, start * 2, columns * rows);
