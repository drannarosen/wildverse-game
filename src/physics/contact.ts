import { bodiesOf, onward, type System, stride, system } from './gravity';

/** Two bodies, the lower number first. */
export type Pair = [first: number, second: number];

/** How far apart two bodies are, and how fast that is growing times the distance itself. */
function between({ position: p, velocity: v }: System, [i, j]: Pair) {
  let squared = 0;
  let opening = 0;
  for (let k = 0; k < 3; k++) {
    const apart = (p[3 * j + k] as number) - (p[3 * i + k] as number);
    squared += apart * apart;
    opening += apart * ((v[3 * j + k] as number) - (v[3 * i + k] as number));
  }
  return { distance: Math.sqrt(squared), opening };
}

/** Every pair among so many bodies, made once for each number. */
const known = new Map<number, Pair[]>();
function pairsOf(count: number): Pair[] {
  const before = known.get(count);
  if (before) return before;
  const pairs = Array.from({ length: count }, (_, i) =>
    Array.from({ length: count - i - 1 }, (_, k): Pair => [i, i + k + 1]),
  ).flat();
  known.set(count, pairs);
  return pairs;
}
const reach = (radii: number[], [i, j]: Pair) => (radii[i] ?? 0) + (radii[j] ?? 0);

/** The first two bodies that touch now, if any do. */
export const touching = (now: System, radii: number[]): Pair | undefined =>
  pairsOf(radii.length).find((pair) => between(now, pair).distance < reach(radii, pair));

/**
 * About how close two bodies come within a step, along the cubic curve that has their places and
 * speeds at both ends. A step is a small part of the time in which they swing past each other,
 * so the curve is within a few parts in a thousand of the truth.
 */
function nearestAlong(from: System, to: System, [i, j]: Pair, time: number): number {
  let nearest = Number.POSITIVE_INFINITY;
  for (let part = 1; part < 16; part++) {
    const s = part / 16;
    const [a, b] = [(1 + 2 * s) * (1 - s) ** 2, s * (1 - s) ** 2 * time];
    const [c, d] = [s * s * (3 - 2 * s), s * s * (s - 1) * time];
    let squared = 0;
    for (let k = 0; k < 3; k++) {
      const gap = (of: Float64Array) => (of[3 * j + k] as number) - (of[3 * i + k] as number);
      const x =
        a * gap(from.position) +
        b * gap(from.velocity) +
        c * gap(to.position) +
        d * gap(to.velocity);
      squared += x * x;
    }
    nearest = Math.min(nearest, squared);
  }
  return Math.sqrt(nearest);
}

/** The time between 0 and `late` when this turns from false to true, to a part in 10^13. */
function turning(late: number, isTrue: (time: number) => boolean): number {
  let [no, yes] = [0, late];
  for (let i = 0; i < 44; i++) {
    const middle = (no + yes) / 2;
    if (isTrue(middle)) yes = middle;
    else no = middle;
  }
  return yes;
}

/**
 * One step of at most this many seconds, ending early where two bodies touch. Two that come
 * closer and part again within the step are looked at where they are closest.
 */
export function upToContact(from: System, radii: number[], most: number) {
  const already = touching(from, radii);
  if (already) return { system: from, time: 0, contact: already };
  const { system: next, time } = onward(from, most);
  const at = (seconds: number) => stride(from, seconds).system;
  let first: { time: number; pair: Pair } | undefined;
  for (const pair of pairsOf(radii.length)) {
    const limit = reach(radii, pair);
    const [before, after] = [between(from, pair), between(next, pair)];
    let closest = time;
    if (after.distance >= limit) {
      if (!(before.opening < 0 && after.opening > 0)) continue;
      // Most pass far from each other. Only a close one is worth the exact search below. Between
      // two of the sixteen looks they move on by less than a tenth of this step's journey.
      const journey = Math.max(before.distance, after.distance);
      if (nearestAlong(from, next, pair, time) > 2 * limit + journey / 10) continue;
      closest = turning(time, (t) => between(at(t), pair).opening > 0);
      if (between(at(closest), pair).distance >= limit) continue;
    }
    const met = turning(closest, (t) => between(at(t), pair).distance < limit);
    if (!first || met < first.time) first = { time: met, pair };
  }
  if (!first) return { system: next, time, contact: undefined };
  return { system: at(first.time), time: first.time, contact: first.pair };
}

/**
 * The second body becomes part of the first. Mass and momentum are kept, and so is the bulge of
 * the first.
 */
export function merge(from: System, into: number, gone: number): System {
  const bodies = bodiesOf(from);
  const [first, second] = [bodies[into], bodies[gone]];
  if (!first || !second) return from;
  const all = first.gm + second.gm;
  const both = (key: 'position' | 'velocity') =>
    first[key].map((own, k) =>
      all === 0 ? own : (first.gm * own + second.gm * (second[key][k] ?? 0)) / all,
    ) as typeof first.position;
  bodies[into] = { ...first, gm: all, position: both('position'), velocity: both('velocity') };
  return system(
    bodies.filter((_, i) => i !== gone),
    from.light,
  );
}
