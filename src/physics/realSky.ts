/**
 * Where the Sun and Moon really are, seen from the turning Earth. The places are JPL's DE440,
 * cut out by art/sky/ephemeris.py. This only reads them: it works nothing out about gravity.
 *
 * The frame turns with Earth: x points to longitude 0 on the equator, z to the north pole.
 * Lengths are in km, as in JPL's tables.
 */
export type Vector = [number, number, number];
/** Rows of a rotation. */
export type Turn = [Vector, Vector, Vector];
export type RealSky = {
  sun: Vector;
  moon: Vector;
  /** From this frame into the Moon's own: x to the middle of its near side, z to its north. */
  toMoon: Turn;
  /** From the directions of the stars, as in star catalogues, into this frame. */
  stars: Turn;
};

/** The first day in the tables, in days after noon on 1 January 2000. */
const START = 9831.5;
/** Each piece covers so many days with so many Chebyshev terms on every axis. */
const shapes = {
  moon: { days: 8, terms: 10, pieces: 915, unit: 0.01, axes: 3 },
  sun: { days: 32, terms: 7, pieces: 230, unit: 0.1, axes: 3 },
  pole: { days: 8, terms: 7, pieces: 915, unit: 1e-10, axes: 2 },
};
type Name = keyof typeof shapes;
export type Tables = Record<Name, Int32Array>;

const DAY = 86_400;
/** 1 January 2000 at noon, in seconds as computers count them. */
const J2000 = 946_728_000;
/** Light's speed in km/s. */
const C = 299_792.458;
/** How much heavier Earth is than the Moon, in DE440: https://ssd.jpl.nasa.gov/astro_par.html */
const EARTH_TO_MOON = 81.3005682;
/**
 * How far an even clock is ahead of the turning Earth, in seconds. It is 69.2 today and drifts by
 * less than a second a year, in which the Moon moves 1 km.
 */
const DELTA_T = 69.2;

export function readTables(file: ArrayBuffer): Tables {
  let at = 0;
  const next = (name: Name) => {
    const { terms, pieces, axes } = shapes[name];
    const part = new Int32Array(file, at, terms * pieces * axes);
    at += part.byteLength;
    return part;
  };
  return { moon: next('moon'), sun: next('sun'), pole: next('pole') };
}

const lastDay = START + shapes.moon.days * shapes.moon.pieces;
/** Light from the Sun left it 8 minutes ago, so the first hour is left out. */
export const covers = (unix: number, _: Tables) => {
  const day = (unix - J2000) / DAY;
  return day > START + 1 / 24 && day < lastDay - 1 / 24;
};

/** One line of a table at this moment, in days after J2000 on an even clock. */
function read(tables: Tables, name: Name, day: number): number[] {
  const { days, terms, unit, axes } = shapes[name];
  const table = tables[name];
  const piece = Math.floor((day - START) / days);
  const x = 2 * ((day - START) / days - piece) - 1;
  return Array.from({ length: axes }, (_, axis) => {
    // Clenshaw's way to add up Chebyshev polynomials.
    let [b1, b2] = [0, 0];
    for (let k = terms - 1; k > 0; k--) {
      const c = table[(piece * terms + k) * axes + axis] as number;
      [b1, b2] = [2 * x * b1 - b2 + c, b1];
    }
    return (x * b1 - b2 + (table[piece * terms * axes + axis] as number)) * unit;
  });
}

const times = (a: Turn, v: Vector): Vector =>
  a.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]) as Vector;
const across = (a: Turn): Turn => [0, 1, 2].map((i) => a.map((row) => row[i])) as Turn;
/** First b, then a. */
const after = (a: Turn, b: Turn): Turn =>
  across(across(b).map((column) => times(a, column)) as Turn);
const turnZ = (angle: number): Turn => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [
    [c, s, 0],
    [-s, c, 0],
    [0, 0, 1],
  ];
};
const turnX = (angle: number): Turn => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [
    [1, 0, 0],
    [0, c, s],
    [0, -s, c],
  ];
};

/** Earth's rotation: the pole's direction, then the turning. IERS Conventions 2010, chapter 5. */
function earthTurn(tables: Tables, day: number, even: number): Turn {
  const [x, y] = read(tables, 'pole', even) as [number, number];
  const a = 1 / (1 + Math.sqrt(1 - x * x - y * y));
  const pole: Turn = [
    [1 - a * x * x, -a * x * y, -x],
    [-a * x * y, 1 - a * y * y, -y],
    [x, y, 1 - a * (x * x + y * y)],
  ];
  const angle = 2 * Math.PI * (0.779057273264 + 1.0027378119113546 * day);
  return after(turnZ(angle + (x * y) / 2), pole);
}

/**
 * The Moon's north pole and turning, from the IAU's working group on such things (Archinal and
 * others 2011, table 2): sizes in degrees, then the angle of each at J2000 and its change a day.
 */
const moonTerms = [
  // right ascension, declination, turning, angle, a day
  [-3.8787, 1.5419, 3.561, 125.045, -0.0529921],
  [-0.1204, 0.0239, 0.1208, 250.089, -0.1059842],
  [0.07, -0.0278, -0.0642, 260.008, 13.0120009],
  [-0.0172, 0.0068, 0.0158, 176.625, 13.3407154],
  [0, 0, 0.0252, 357.529, 0.9856003],
  [0.0072, -0.0029, -0.0066, 311.589, 26.4057084],
  [0, 0.0009, -0.0047, 134.963, 13.064993],
  [0, 0, -0.0046, 276.617, 0.3287146],
  [0, 0, 0.0028, 34.226, 1.7484877],
  [-0.0052, 0.0008, 0.0052, 15.134, -0.1589763],
  [0, 0, 0.004, 119.743, 0.0036096],
  [0, 0, 0.0019, 239.961, 0.1643573],
  [0.0043, -0.0009, -0.0044, 25.053, 12.9590088],
] as const;

function moonTurn(even: number): Turn {
  const century = even / 36_525;
  const radians = Math.PI / 180;
  let ascension = 269.9949 + 0.0031 * century;
  let declination = 66.5392 + 0.013 * century;
  let turned = 38.3213 + 13.17635815 * even - 1.4e-12 * even * even;
  for (const [a, d, w, start, daily] of moonTerms) {
    const angle = (start + daily * even) * radians;
    ascension += a * Math.sin(angle);
    declination += d * Math.cos(angle);
    turned += w * Math.sin(angle);
  }
  return after(
    turnZ((turned % 360) * radians),
    after(turnX((90 - declination) * radians), turnZ((90 + ascension) * radians)),
  );
}

/** The sky at this moment, in seconds since 1970 as computers count them. */
export function realSky(unix: number, tables: Tables): RealSky {
  if (!covers(unix, tables)) throw new RangeError('The tables do not cover this date.');
  const day = (unix - J2000) / DAY;
  const even = day + DELTA_T / DAY;
  const turn = earthTurn(tables, day, even);
  /**
   * We see each where it was when its light left. That, and the tilt of the light by our own
   * speed, together leave where it was then as seen from where Earth was then.
   */
  const seen = (place: (day: number) => Vector) =>
    place(even - Math.hypot(...place(even)) / C / DAY);
  const moon = (day: number) => read(tables, 'moon', day) as Vector;
  const sun = (day: number) => {
    // The table counts from the balance point of Earth and Moon.
    const m = moon(day);
    return read(tables, 'sun', day).map(
      (x, i) => x + (m[i] as number) / (1 + EARTH_TO_MOON),
    ) as Vector;
  };
  const moonSeen = seen(moon);
  return {
    sun: times(turn, seen(sun)),
    moon: times(turn, moonSeen),
    toMoon: after(moonTurn(even - Math.hypot(...moonSeen) / C / DAY), across(turn)),
    stars: turn,
  };
}
