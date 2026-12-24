import catalogue from './orionSky.json';

/**
 * The stars an eye can see around Orion, from the Yale Bright Star Catalogue by way of
 * art/sky/orion.py.
 * Places are in degrees on a flat map, with north up and east to the left.
 */
export type SkyStar = { x: number; y: number; magnitude: number; colorIndex: number | null };

export const sky = new Map(
  (catalogue as [number, number, number, number, number | null][]).map(
    ([hr, x, y, magnitude, colorIndex]) => [hr, { x, y, magnitude, colorIndex }],
  ),
);

/** A star for the brothers to wake. `hr` is its number in the catalogue. */
export type AtlasStar = { name: string; hr: number; temperature: number; source: string };

/**
 * Orion's seven brightest stars, in the order they are woken: the red one, the blue one, the belt
 * so that three in a row come together, then the last two. Temperatures are in kelvin, at the
 * surface; for Mintaka and Alnitak, which are several stars each, that of the brightest.
 */
export const orion: AtlasStar[] = [
  {
    name: 'Betelgeuse',
    hr: 2061,
    temperature: 3779,
    source: 'https://en.wikipedia.org/wiki/Betelgeuse',
  },
  {
    name: 'Rigel',
    hr: 1713,
    temperature: 12_100,
    source: 'https://en.wikipedia.org/wiki/Rigel',
  },
  {
    name: 'Mintaka',
    hr: 1852,
    temperature: 31_400,
    source: 'https://en.wikipedia.org/wiki/Mintaka',
  },
  {
    name: 'Alnilam',
    hr: 1903,
    temperature: 25_000,
    source: 'https://en.wikipedia.org/wiki/Alnilam',
  },
  {
    name: 'Alnitak',
    hr: 1948,
    temperature: 29_500,
    source: 'https://en.wikipedia.org/wiki/Alnitak',
  },
  {
    name: 'Bellatrix',
    hr: 1790,
    temperature: 22_017,
    source: 'https://en.wikipedia.org/wiki/Bellatrix',
  },
  {
    name: 'Saiph',
    hr: 2004,
    temperature: 25_700,
    source: 'https://en.wikipedia.org/wiki/Saiph',
  },
];

type Joined = [from: number, to: number][];

/** The hourglass that the seven make. */
export const hourglass: Joined = [
  [2061, 1790],
  [2061, 1948],
  [1790, 1852],
  [1852, 1903],
  [1903, 1948],
  [1948, 2004],
  [1852, 1713],
  [2004, 1713],
];

/**
 * The rest of the hunter, shown once all seven shine: his head, his raised arm and club, and his
 * shield. Which stars make each part: https://en.wikipedia.org/wiki/Orion_(constellation)
 */
const hunter: Joined = [
  [2061, 1879],
  [1879, 1790],
  [2061, 2124],
  [2124, 2199],
  [2199, 2159],
  [2159, 2047],
  [2199, 2135],
  [1790, 1543],
  [1570, 1544],
  [1544, 1543],
  [1543, 1552],
  [1552, 1567],
  [1567, 1601],
];

export const figure = [hourglass, hunter] as const;
