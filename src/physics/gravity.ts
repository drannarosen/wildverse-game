/**
 * The gravity between every pair of bodies, in centimetres, grams and seconds: Newton's, with the
 * first correction that relativity makes to it, as JPL uses it for its own ephemerides. A body is
 * a point, though one may bulge at its middle. Left out: tides, and what falls as the fourth power
 * of the speed of light.
 *
 * Bodies carry G times their mass, because orbits give that product to about ten digits, while G
 * alone is known to only about five.
 */
export type System = {
  /** G times mass, in cm³/s². */
  gm: number[];
  /** Which of them bulge, and how. */
  bulge: (Bulge | undefined)[];
  /** The speed of light, in cm/s. If it is infinite, this is Newton's gravity alone. */
  light: number;
  /** x, y and z of each body in turn, in cm. */
  position: Float64Array;
  /** The same, in cm/s. */
  velocity: Float64Array;
  /** The step in time that suited the last move, in seconds. */
  step: number;
};

/** A spinning body is wider at its middle, and that pulls a little differently. */
export type Bulge = {
  /** The body's J2, times its G times mass, times its radius squared, in cm⁵/s². */
  strength: number;
  /** The axis it spins about, of length one. */
  pole: Three;
};
type Three = [x: number, y: number, z: number];
export type Heavy = { gm: number; position: Three; velocity: Three; bulge?: Bulge | undefined };

/** The speed of light in cm/s, exact by the definition of the metre. */
export const LIGHT = 2.99792458e10;

export function system(bodies: Heavy[], light = LIGHT): System {
  const made: System = {
    gm: bodies.map(({ gm }) => gm),
    bulge: bodies.map(({ bulge }) => bulge),
    light,
    position: Float64Array.from(bodies.flatMap(({ position }) => position)),
    velocity: Float64Array.from(bodies.flatMap(({ velocity }) => velocity)),
    step: 0,
  };
  // The shortest time in which any pair would swing past each other is a good first guess.
  const { quickest } = pull(made, made.position, made.velocity);
  return { ...made, step: quickest / 4 };
}

/** The bodies one by one, to change them and make a new system of them. */
export const bodiesOf = ({ gm, bulge, position, velocity }: System): Heavy[] =>
  gm.map((one, i) => ({
    gm: one,
    bulge: bulge[i],
    position: [...position.subarray(3 * i, 3 * i + 3)] as Three,
    velocity: [...velocity.subarray(3 * i, 3 * i + 3)] as Three,
  }));

type Pulling = Pick<System, 'gm' | 'bulge' | 'light'>;

/** The acceleration of each body, its distance to the nearest other, and the quickest pair. */
function pull(from: Pulling, position: Float64Array, velocity: Float64Array) {
  const { gm, bulge, light } = from;
  const acceleration = new Float64Array(position.length);
  const nearest = new Float64Array(gm.length).fill(Number.POSITIVE_INFINITY);
  /** The sum of G times mass over distance, for all the others. */
  const depth = new Float64Array(gm.length);
  let quickest = Number.POSITIVE_INFINITY;
  const add = (i: number, by: number) => {
    acceleration[i] = (acceleration[i] as number) + by;
  };
  // This is where nearly all the time goes, so nothing is made anew inside the loops.
  for (let i = 0; i < gm.length; i++) {
    const [x, y, z] = [3 * i, 3 * i + 1, 3 * i + 2];
    const mine = gm[i] as number;
    for (let j = i + 1; j < gm.length; j++) {
      const other = gm[j] as number;
      const dx = (position[3 * j] as number) - (position[x] as number);
      const dy = (position[3 * j + 1] as number) - (position[y] as number);
      const dz = (position[3 * j + 2] as number) - (position[z] as number);
      const squared = dx * dx + dy * dy + dz * dz;
      const distance = Math.sqrt(squared);
      const cubed = squared * distance;
      add(x, (other * dx) / cubed);
      add(y, (other * dy) / cubed);
      add(z, (other * dz) / cubed);
      add(3 * j, (-mine * dx) / cubed);
      add(3 * j + 1, (-mine * dy) / cubed);
      add(3 * j + 2, (-mine * dz) / cubed);
      depth[i] = (depth[i] as number) + other / distance;
      depth[j] = (depth[j] as number) + mine / distance;
      if (distance < (nearest[i] as number)) nearest[i] = distance;
      if (distance < (nearest[j] as number)) nearest[j] = distance;
      const swing = Math.sqrt(cubed / (mine + other));
      if (swing < quickest) quickest = swing;
    }
  }
  const newton = light < Number.POSITIVE_INFINITY ? acceleration.slice() : acceleration;
  for (const [i, one] of bulge.entries()) if (one) addBulge(gm, i, one, position, acceleration);
  if (newton !== acceleration) addRelativity(from, position, velocity, newton, depth, acceleration);
  return { acceleration, nearest, quickest };
}

/** What the bulge of this body does to all the others, and they to it. */
function addBulge(
  gm: number[],
  i: number,
  { strength, pole }: Bulge,
  position: Float64Array,
  acceleration: Float64Array,
) {
  const mine = gm[i] as number;
  for (let j = 0; j < gm.length; j++) {
    if (j === i) continue;
    const dx = (position[3 * j] as number) - (position[3 * i] as number);
    const dy = (position[3 * j + 1] as number) - (position[3 * i + 1] as number);
    const dz = (position[3 * j + 2] as number) - (position[3 * i + 2] as number);
    const squared = dx * dx + dy * dy + dz * dz;
    const along = dx * pole[0] + dy * pole[1] + dz * pole[2];
    const all = (-1.5 * strength) / (squared * squared * Math.sqrt(squared));
    const out = all * (1 - (5 * along * along) / squared);
    const up = all * 2 * along;
    const back = (gm[j] as number) / mine;
    for (let k = 0; k < 3; k++) {
      const by = out * (k === 0 ? dx : k === 1 ? dy : dz) + up * (pole[k] as number);
      acceleration[3 * j + k] = (acceleration[3 * j + k] as number) + by;
      acceleration[3 * i + k] = (acceleration[3 * i + k] as number) - by * back;
    }
  }
}

/**
 * Relativity's first correction, by Einstein, Infeld and Hoffmann. This is equation 27, with beta
 * and gamma both 1, of Folkner and others, "The Planetary and Lunar Ephemerides DE430 and DE431",
 * 2014: https://ipnpr.jpl.nasa.gov/progress_report/42-196/196C.pdf . As they do, it uses Newton's
 * accelerations inside the correction, which leaves an error in the fourth power of light's speed.
 */
function addRelativity(
  { gm, light }: Pulling,
  position: Float64Array,
  velocity: Float64Array,
  newton: Float64Array,
  depth: Float64Array,
  acceleration: Float64Array,
) {
  const small = 1 / (light * light);
  for (let a = 0; a < gm.length; a++) {
    const [ax, ay, az] = [
      velocity[3 * a] as number,
      velocity[3 * a + 1] as number,
      velocity[3 * a + 2] as number,
    ];
    const own = ax * ax + ay * ay + az * az - 4 * (depth[a] as number);
    let [sx, sy, sz] = [0, 0, 0];
    for (let b = 0; b < gm.length; b++) {
      const other = gm[b] as number;
      if (b === a || other === 0) continue;
      // From a to b.
      const dx = (position[3 * b] as number) - (position[3 * a] as number);
      const dy = (position[3 * b + 1] as number) - (position[3 * a + 1] as number);
      const dz = (position[3 * b + 2] as number) - (position[3 * a + 2] as number);
      const bx = velocity[3 * b] as number;
      const by = velocity[3 * b + 1] as number;
      const bz = velocity[3 * b + 2] as number;
      const nx = newton[3 * b] as number;
      const ny = newton[3 * b + 1] as number;
      const nz = newton[3 * b + 2] as number;
      const squared = dx * dx + dy * dy + dz * dz;
      const distance = Math.sqrt(squared);
      const cubed = squared * distance;
      const opening = dx * bx + dy * by + dz * bz;
      const toward =
        own -
        (depth[b] as number) +
        2 * (bx * bx + by * by + bz * bz) -
        4 * (ax * bx + ay * by + az * bz) -
        (1.5 * opening * opening) / squared +
        0.5 * (dx * nx + dy * ny + dz * nz);
      const sideways = 3 * opening - 4 * (dx * ax + dy * ay + dz * az);
      const near = other / cubed;
      const drag = (3.5 * other) / distance;
      sx += near * (dx * toward + sideways * (ax - bx)) + drag * nx;
      sy += near * (dy * toward + sideways * (ay - by)) + drag * ny;
      sz += near * (dz * toward + sideways * (az - bz)) + drag * nz;
    }
    acceleration[3 * a] = (acceleration[3 * a] as number) + sx * small;
    acceleration[3 * a + 1] = (acceleration[3 * a + 1] as number) + sy * small;
    acceleration[3 * a + 2] = (acceleration[3 * a + 2] as number) + sz * small;
  }
}

/** Each step is made this many times over, split into 1, 2, 3... parts. */
const COLUMNS = 6;
/** The error of one step then falls as this power of its length. */
const ERROR_POWER = 2 * COLUMNS - 1;

/**
 * One step. Leapfrog is symmetric in time, so its error is a series in the square of the step.
 * Six leapfrogs of 1 to 6 parts give six terms to cancel, leaving a method of order twelve. This
 * is Richardson's extrapolation, and its weights follow from the numbers 1 to 6 alone.
 *
 * In relativity the pull depends on speed too, which a plain leapfrog cannot follow and stay
 * symmetric. So a second copy of the speeds is carried along, half a part apart from the first.
 * Each is changed by the pull that belongs to the other, and never by its own.
 *
 * `error` compares the last two answers: the largest change in any body's place, as a fraction of
 * its distance to its nearest neighbour.
 */
export function stride(from: System, time: number): { system: System; error: number } {
  const { gm, position, velocity } = from;
  const start = pull(from, position, velocity);
  const relative = from.light < Number.POSITIVE_INFINITY;
  const size = position.length;
  // Changes are added up apart from the places themselves, which are far larger.
  let rows: Float64Array[] = [];
  let error = 0;
  for (let parts = 1; parts <= COLUMNS; parts++) {
    const h = time / parts;
    const moved = new Float64Array(size);
    const gained = new Float64Array(size);
    const twin = new Float64Array(size);
    const kick = (speeds: Float64Array, by: number, { acceleration }: typeof start) => {
      for (let i = 0; i < size; i++) (speeds[i] as number) += (acceleration[i] as number) * by;
    };
    const drift = (by: number) => {
      for (let i = 0; i < size; i++) {
        (moved[i] as number) += ((velocity[i] as number) + (gained[i] as number)) * by;
      }
    };
    kick(gained, h / 2, start);
    for (let part = 1; part <= parts; part++) {
      if (relative) {
        drift(h / 2);
        kick(twin, h, pull(from, plus(position, moved), plus(velocity, gained)));
        drift(h / 2);
      } else drift(h);
      const now = pull(from, plus(position, moved), relative ? plus(velocity, twin) : velocity);
      kick(gained, part === parts ? h / 2 : h, now);
    }

    // Aitken and Neville's table: each new row cancels one more term.
    const row = [Float64Array.of(...moved, ...gained)];
    for (const [k, above] of rows.entries()) {
      const left = row[k] as Float64Array;
      const weight = (parts / (parts - k - 1)) ** 2 - 1;
      row.push(left.map((x, i) => x + (x - (above[i] as number)) / weight));
    }
    rows = row;
  }
  const [best, second] = rows.slice(-2).reverse() as [Float64Array, Float64Array];
  for (let i = 0; i < gm.length; i++) {
    const off = (first: number) =>
      Math.hypot(...[0, 1, 2].map((k) => (best[first + k] ?? 0) - (second[first + k] ?? 0)));
    const change = Math.max(off(3 * i), off(size + 3 * i) * Math.abs(time));
    error = Math.max(error, change / (start.nearest[i] as number));
  }
  return {
    system: {
      ...from,
      position: plus(position, best),
      velocity: plus(velocity, best.subarray(size)),
    },
    error,
  };
}

/** The two added up. A plain loop is several times as fast here as `map`. */
function plus(all: Float64Array, change: Float64Array): Float64Array {
  const sum = new Float64Array(all.length);
  for (let i = 0; i < sum.length; i++) sum[i] = (all[i] as number) + (change[i] as number);
  return sum;
}

/** One step that is good enough, of at most this many seconds, or back in time if negative. */
export function onward(from: System, most: number, tolerance = 1e-12) {
  let now = from;
  while (true) {
    const last = now.step >= Math.abs(most);
    const time = last ? most : Math.sign(most) * now.step;
    // As two points fall together the steps shrink without end. Real bodies touch before that.
    if (!(Math.abs(time) > 0) || most - time === most) throw new Error('Two bodies meet');
    const { system: next, error } = stride(now, time);
    // Aim a little under the tolerance, so that most steps are accepted.
    const suits = Math.abs(time) * 0.9 * (tolerance / error) ** (1 / ERROR_POWER);
    if (!(error <= tolerance)) {
      now = { ...now, step: suits };
      continue;
    }
    // A last step is cut short by the clock, so it says little about what would suit.
    return { system: { ...next, step: last ? Math.max(now.step, suits) : suits }, time };
  }
}

/** Move everything on by this many seconds, or back if negative. */
export function advance(from: System, seconds: number, tolerance = 1e-12): System {
  let now = from;
  let left = seconds;
  while (left !== 0) {
    const { system: next, time } = onward(now, left, tolerance);
    now = next;
    left = time === left ? 0 : left - time;
  }
  return now;
}

/**
 * Kinetic and potential energy together, times G, which must stay the same. Relativity's part
 * follows from the Lagrangian of Einstein, Infeld and Hoffmann (Landau and Lifshitz, "The
 * Classical Theory of Fields", equation 106.17), and is kept up to the fourth power of the speed
 * of light.
 */
export function energy({ gm, bulge, light, position, velocity }: System): number {
  const small = 1 / light ** 2;
  const three = (from: Float64Array, i: number) => [...from.subarray(3 * i, 3 * i + 3)];
  const dot = (a: number[], b: number[]) => a.reduce((sum, x, k) => sum + x * (b[k] ?? 0), 0);
  let sum = 0;
  for (const [i, mine] of gm.entries()) {
    const speed = three(velocity, i);
    const squared = dot(speed, speed);
    let depth = 0;
    for (const [j, other] of gm.entries()) {
      if (j === i) continue;
      const apart = three(position, j).map((x, k) => x - (position[3 * i + k] ?? 0));
      const distance = Math.hypot(...apart);
      const its = three(velocity, j);
      depth += other / distance;
      const along = (dot(speed, apart) * dot(its, apart)) / distance ** 2;
      const moving = 1.5 * squared - (7 * dot(speed, its) + along) / 4;
      // Each pair is met twice, so half of it is added each time.
      sum += ((mine * other) / distance) * (moving * small - 1 / 2);
      const { strength = 0, pole = [0, 0, 1] } = bulge[i] ?? {};
      const up = dot(apart, pole) / distance;
      sum += ((other * strength) / distance ** 3) * ((3 * up * up - 1) / 2);
    }
    sum += mine * (squared / 2 + small * ((3 / 8) * squared ** 2 + depth ** 2 / 2));
  }
  return sum;
}
