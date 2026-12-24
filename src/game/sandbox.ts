import { AU, bodyNames, DAY, gmOf, radiusOf, realStart, sinceStart } from '../content/solarSystem';
import { merge, upToContact } from '../physics/contact';
import { advance, bodiesOf, type System, system } from '../physics/gravity';

/** What a boy can throw: something with the mass and size of Earth, of Jupiter or of the Sun. */
export const things = ['world', 'giant', 'star'] as const;
export type Thing = (typeof things)[number];
const madeLike: Record<Thing, string> = { world: 'Earth', giant: 'Jupiter', star: 'Sun' };

export type Body = {
  /** Never used twice. */
  id: number;
  /** A planet's name, or for something thrown, what it is. */
  name: string;
  thrown: boolean;
  /** In cm. */
  radius: number;
  /** How far from the Sun it began, in cm. */
  from: number;
  /** How far around the Sun it has gone since then, in radians, and whether that was told. */
  turned: number;
  told: boolean;
  /** It will never come back. */
  leaving: boolean;
  /** Only for the Sun: it is not there any more, and this is where it would be. */
  gone?: boolean;
  /** Where it has been: x, y and z in turn, in cm from the middle, the oldest first. */
  path: number[];
};

/** Our solar system, and whatever has been thrown into it. The Sun is always the first. */
export type Sandbox = {
  system: System;
  bodies: Body[];
  /** Seconds since NASA's places were read, at the start of 2027. */
  time: number;
  slide: Slide;
  next: number;
  changed: Changed[];
};
/** How many times as heavy as it really is, or 0 if it is gone. The latest is last. */
export type Changed = { name: string; times: number };

/** What a boy can do to our own Sun and planets, and what their mass is multiplied by. */
const changes = { lighter: 1 / 2, heavier: 2, gone: 0 } as const;
export type Change = keyof typeof changes;

export type Event = {
  /**
   * Something thrown fell into the Sun, went all the way around it, or left for ever; two others
   * became one; or a planet left for ever.
   */
  type: 'fell' | 'around' | 'away' | 'crash' | 'lost';
  /** What it happened to. In a crash, the one that is gone. */
  body: Body;
  /** The one it became part of. */
  into?: Body | undefined;
};

/** The three ways a world can go. Which they have found is remembered during a visit. */
export const ways = ['fell', 'around', 'away'] as const;
export type Way = (typeof ways)[number];
export const isWay = (type: Event['type']): type is Way =>
  (ways as readonly string[]).includes(type);
export const nextToFind = (found: readonly Way[]) => ways.find((way) => !found.includes(way));

export const MOST_THROWN = 8;

/** After this many throws every button of the sandbox is out. */
export const ALL_OUT = 4;
/**
 * The buttons that are out once they have seen this many throws through to an end, with this many
 * still in the sky. A throw counts however it ends, so nobody is ever stuck.
 */
export const buttonsAfter = (seen: number, inSky: number) => ({
  look: seen >= 1,
  // The first time there is nothing to choose between.
  things: seen >= 2 ? things.slice(0, seen) : [],
  pause: seen >= ALL_OUT,
  putBack: seen >= ALL_OUT || inSky >= MOST_THROWN,
  /** Touching the Sun or a planet offers to change it. */
  change: seen >= ALL_OUT,
});
/**
 * Points of a path are this far apart, as a fraction of the distance to the Sun, and close enough
 * that it bends by no more than this many radians between them.
 */
const PATH_STEP = 0.025;
const PATH_BEND = 0.07;
/** Enough for nearly one lap. */
const PATH_LENGTH = 242;
/** What is leaving is followed this far, five times as far as Neptune. */
const LET_GO = 150 * AU;
/** The view stays with the Sun and what is about this close to it. */
const TOGETHER = 2 * AU;
/** Nothing can be made heavier than eight Suns, or lighter than an eighth of what it is. */
const HEAVIEST = 8 * gmOf('Sun');
const LIGHTEST = 1 / 8;

type Three = [x: number, y: number, z: number];
const three = (from: Float64Array, i: number): Three => [
  from[3 * i] ?? 0,
  from[3 * i + 1] ?? 0,
  from[3 * i + 2] ?? 0,
];
const apart = (from: Float64Array, i: number, j = 0) => {
  const [a, b] = [three(from, i), three(from, j)];
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
};

/**
 * The balance point of the Sun and what is close to it, and how fast that moves. Two stars
 * circle around it. A star farther off counts for less, smoothly, so the view never jumps.
 */
function balance({ gm, position, velocity }: System) {
  if (gm[0] === 0) {
    // Without the Sun nothing holds the planets together. We stay where it would have been.
    const [[x, y, z], [vx, vy, vz]] = [three(position, 0), three(velocity, 0)];
    return { x, y, z, vx, vy, vz };
  }
  const sum = [0, 0, 0, 0, 0, 0];
  let all = 0;
  for (const [i, mass] of gm.entries()) {
    const weight = mass / (1 + (apart(position, i) / TOGETHER) ** 4);
    all += weight;
    for (let k = 0; k < 3; k++) {
      sum[k] = (sum[k] ?? 0) + weight * (position[3 * i + k] ?? 0);
      sum[k + 3] = (sum[k + 3] ?? 0) + weight * (velocity[3 * i + k] ?? 0);
    }
  }
  const [x = 0, y = 0, z = 0, vx = 0, vy = 0, vz = 0] = sum.map((part) => part / all);
  return { x, y, z, vx, vy, vz };
}
type Middle = ReturnType<typeof balance>;

/** How far the view still is from the balance point, since something heavy came in, and when. */
export type Slide = Middle & { since: number };
const still: Slide = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, since: 0 };
/** Seconds for the view to settle on a new balance point. */
const SETTLE = 40 * DAY;

/** The middle of the view. It starts and stops gently, as a spring without a wobble does. */
function middleAt(system: System, slide: Slide, time: number): Middle {
  const to = balance(system);
  const t = (time - slide.since) / SETTLE;
  const fade = Math.exp(-t);
  const part = (off: number, speed: number) => {
    const pull = off + speed * SETTLE;
    return { at: (off + pull * t) * fade, moving: ((pull - off - pull * t) * fade) / SETTLE };
  };
  const [x, y, z] = [part(slide.x, slide.vx), part(slide.y, slide.vy), part(slide.z, slide.vz)];
  return {
    x: to.x + x.at,
    y: to.y + y.at,
    z: to.z + z.at,
    vx: to.vx + x.moving,
    vy: to.vy + y.moving,
    vz: to.vz + z.moving,
  };
}
export const middleOf = ({ system, slide, time }: Pick<Sandbox, 'system' | 'slide' | 'time'>) =>
  middleAt(system, slide, time);

/** The lap a planet has just made, if the Sun alone had pulled on it: an exact ellipse. */
function lastLap(system: System, i: number): number[] {
  const { gm, position, velocity } = system;
  const middle = balance(system);
  const all = (gm[0] ?? 0) + (gm[i] ?? 0);
  const [r, v] = [position, velocity].map((from) => {
    const [body, sun] = [three(from, i), three(from, 0)];
    return body.map((x, k) => x - (sun[k] ?? 0));
  }) as [Three, Three];
  const far = Math.hypot(...r);
  const size = 1 / (2 / far - Math.hypot(...v) ** 2 / all);
  const opening = r[0] * v[0] + r[1] * v[1] + r[2] * v[2];
  // e cos E and e sin E, from the distance and from how fast it grows.
  const [ec, es] = [1 - far / size, opening / Math.sqrt(all * size)];
  const pace = Math.sqrt(all / size ** 3);
  return Array.from({ length: PATH_LENGTH }, (_, n) => {
    const turn = (n + 1 - PATH_LENGTH) * PATH_STEP;
    // Lagrange's f and g: any later or earlier place is a sum of the place and speed now.
    const f = 1 - (size / far) * (1 - Math.cos(turn));
    const later = turn - ec * Math.sin(turn) + es * (1 - Math.cos(turn));
    const g = later / pace - (turn - Math.sin(turn)) / pace;
    return [0, 1, 2].map(
      (k) =>
        f * (r[k] ?? 0) +
        g * (v[k] ?? 0) +
        (position[k] ?? 0) -
        ([middle.x, middle.y, middle.z][k] ?? 0),
    );
  }).flat();
}

/** The real solar system at this moment, in milliseconds since 1970. */
export function newSandbox(now: number): Sandbox {
  const time = sinceStart(now);
  const today = advance(realStart(), time);
  const bodies = bodyNames.map(
    (name, i): Body => ({
      id: i,
      name,
      thrown: false,
      radius: radiusOf(name),
      from: apart(today.position, i),
      turned: 0,
      told: false,
      leaving: false,
      // The Sun hardly moves, and the Moon goes with Earth.
      path: name === 'Sun' || name === 'Moon' ? [] : lastLap(today, i),
    }),
  );
  return { system: today, bodies, time, slide: still, next: bodies.length, changed: [] };
}

type Flat = { x: number; y: number };

/** Put something in at this place, moving this fast, both seen from the middle of the view. */
export function throwWorld(from: Sandbox, thing: Thing, at: Flat, speed: Flat): Sandbox {
  if (from.bodies.filter((body) => body.thrown).length >= MOST_THROWN) return from;
  const middle = middleOf(from);
  const placed: Three = [middle.x + at.x, middle.y + at.y, middle.z];
  const moving: Three = [middle.vx + speed.x, middle.vy + speed.y, middle.vz];
  const like = madeLike[thing];
  const next = system(
    [...bodiesOf(from.system), { gm: gmOf(like), position: placed, velocity: moving }],
    from.system.light,
  );
  const body: Body = {
    id: from.next,
    name: thing,
    thrown: true,
    radius: radiusOf(like),
    from: apart(next.position, from.bodies.length),
    turned: 0,
    told: false,
    leaving: false,
    path: [at.x, at.y, 0],
  };
  return {
    ...from,
    system: next,
    slide: glide(from, next),
    bodies: [...from.bodies, body],
    next: from.next + 1,
  };
}

/** Something heavy moves the balance point at once, and the view follows in its own time. */
function glide(from: Sandbox, next: System): Slide {
  const [middle, to] = [middleOf(from), balance(next)];
  return {
    x: middle.x - to.x,
    y: middle.y - to.y,
    z: middle.z - to.z,
    vx: middle.vx - to.vx,
    vy: middle.vy - to.vy,
    vz: middle.vz - to.vz,
    since: from.time,
  };
}

/**
 * What if one of ours were twice as heavy, or half, or not there at all? Only its mass changes,
 * at once: not its size, its place, or how it moves. What cannot be done gives the same back.
 */
export function change(from: Sandbox, id: number, how: Change): Sandbox {
  const i = from.bodies.findIndex((body) => body.id === id);
  const [body, heavy] = [from.bodies[i], bodiesOf(from.system)[i]];
  if (!body || !heavy || body.thrown || body.gone) return from;
  const by = changes[how];
  const others = from.changed.filter(({ name }) => name !== body.name);
  const times = by * (from.changed.find(({ name }) => name === body.name)?.times ?? 1);
  if (how === 'heavier' && heavy.gm * by > 1.001 * HEAVIEST) return from;
  if (how === 'lighter' && times < LIGHTEST) return from;

  const { bulge } = heavy;
  const after = {
    ...heavy,
    gm: heavy.gm * by,
    bulge: bulge && by > 0 ? { ...bulge, strength: bulge.strength * by } : undefined,
  };
  // The Sun stays on the list, as a place that weighs nothing, because all is seen from there.
  const removed = how === 'gone' && i > 0;
  const next = system(
    bodiesOf(from.system).flatMap((one, k) => (k !== i ? [one] : removed ? [] : [after])),
    from.system.light,
  );
  return {
    ...from,
    system: next,
    slide: glide(from, next),
    bodies: from.bodies.flatMap((one, k) =>
      k !== i ? [one] : removed ? [] : [how === 'gone' ? { ...one, gone: true } : one],
    ),
    changed: times === 1 ? others : [...others, { name: body.name, times }],
  };
}

/**
 * Throws for a child at a keyboard, who cannot pull: let go, around in a circle, and away, in
 * turn. They start between Venus and Earth, each a good way around from the last, so that they do
 * not run into each other.
 */
export function sampleThrow(n: number): { at: Flat; speed: Flat } {
  const far = 0.85 * AU;
  const turn = 2.4 * n;
  const quick = ([0, 1, 1.5][n % 3] ?? 0) * Math.sqrt(gmOf('Sun') / far);
  return {
    at: { x: far * Math.cos(turn), y: far * Math.sin(turn) },
    speed: { x: -quick * Math.sin(turn), y: quick * Math.cos(turn) },
  };
}

/** Is this one moving too fast for all the others together to bring it back? */
export function escaping({ gm, position, velocity }: System, i: number): boolean {
  const others = gm.map((mass, j) => (j === i ? 0 : mass));
  const all = others.reduce((sum, mass) => sum + mass, 0);
  let [squared, outward, pull] = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const mean = (from: Float64Array) =>
      others.reduce((sum, mass, j) => sum + mass * (from[3 * j + k] ?? 0), 0) / all;
    const speed = (velocity[3 * i + k] ?? 0) - mean(velocity);
    squared += speed * speed;
    outward += speed * ((position[3 * i + k] ?? 0) - mean(position));
  }
  for (const [j, mass] of others.entries()) if (mass > 0) pull += mass / apart(position, i, j);
  // For two bodies this is the exact condition, whatever they weigh.
  return outward > 0 && squared / 2 > (pull * (all + (gm[i] ?? 0))) / all;
}

/** How far around the Sun this one went, seen from the north, in radians. */
function turnOf(before: System, after: System, i: number): number {
  const [a, b] = [before, after].map(({ position: p }) =>
    Math.atan2((p[3 * i + 1] ?? 0) - (p[1] ?? 0), (p[3 * i] ?? 0) - (p[0] ?? 0)),
  ) as [number, number];
  const turn = b - a;
  return turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI));
}

/** How far apart the points of this one's path should be here. */
function spacing(before: System, after: System, i: number, seconds: number): number {
  const [v, w] = [three(before.velocity, i), three(after.velocity, i)];
  const gain = w.map((x, k) => (x - (v[k] ?? 0)) / seconds) as Three;
  const aside = Math.hypot(
    v[1] * gain[2] - v[2] * gain[1],
    v[2] * gain[0] - v[0] * gain[2],
    v[0] * gain[1] - v[1] * gain[0],
  );
  const near = Math.min(apart(before.position, i), apart(after.position, i));
  // The radius of the circle that fits the bend here.
  const bend = aside > 0 ? Math.hypot(...v) ** 3 / aside : Number.POSITIVE_INFINITY;
  return Math.min(PATH_STEP * near, PATH_BEND * bend);
}

/** Add to each path what happened in one step. `drawn` holds what this frame has added so far. */
function draw(
  { bodies, slide, time, system: from }: Sandbox,
  to: System,
  seconds: number,
  drawn: Map<number, number[]>,
) {
  const start = middleAt(from, slide, time);
  const end = middleAt(to, slide, time + seconds);
  for (const [i, { id, path }] of bodies.entries()) {
    // The Sun and the Moon have no path.
    if (path.length === 0) continue;
    const mine = drawn.get(id) ?? [];
    drawn.set(id, mine);
    const space = spacing(from, to, i, seconds);
    const [p, v, q, w] = [from.position, from.velocity, to.position, to.velocity].map((all) =>
      three(all, i),
    ) as [Three, Three, Three, Three];
    const parts = Math.min(
      Math.max(Math.ceil(Math.hypot(...q.map((x, k) => x - (p[k] ?? 0))) / space), 1),
      40,
    );
    for (let part = 1; part <= parts; part++) {
      // Hermite's cubic through both places, with both speeds. The middle moves evenly.
      const s = part / parts;
      const [a, b] = [(1 + 2 * s) * (1 - s) ** 2, s * (1 - s) ** 2 * seconds];
      const [c, d] = [s * s * (3 - 2 * s), s * s * (s - 1) * seconds];
      const at = (k: 0 | 1 | 2, first: number, last: number) =>
        a * p[k] + b * v[k] + c * q[k] + d * w[k] - first - (last - first) * s;
      const spot: Three = [at(0, start.x, end.x), at(1, start.y, end.y), at(2, start.z, end.z)];
      const before = mine.length > 0 ? mine : path;
      const step = Math.hypot(
        spot[0] - (before[before.length - 3] ?? 0),
        spot[1] - (before[before.length - 2] ?? 0),
        spot[2] - (before[before.length - 1] ?? 0),
      );
      if (step >= space) mine.push(...spot);
    }
  }
}

/**
 * Let time pass. Each frame may take only so many steps, so that a tablet keeps up. If two stars
 * whirl so close that more are needed, time goes slower for a while, and nothing is skipped.
 */
export function pass(from: Sandbox, seconds: number, steps = 24) {
  let now = from;
  let left = seconds;
  const events: Event[] = [];
  const drawn = new Map<number, number[]>();
  for (let step = 0; step < steps && left > 0; step++) {
    const before = now.system;
    const {
      system: after,
      time,
      contact,
    } = upToContact(
      before,
      // Nothing can touch what is not there.
      now.bodies.map(({ radius, gone }) => (gone ? Number.NEGATIVE_INFINITY : radius)),
      left,
    );
    left = time === left ? 0 : left - time;
    if (time > 0) draw(now, after, time, drawn);
    const bodies = now.bodies.map((body, i) =>
      body.thrown ? { ...body, turned: body.turned + turnOf(before, after, i) } : body,
    );
    now = { ...now, system: after, bodies, time: now.time + time };
    if (!contact) continue;

    // The Sun stays, or the one with more mass.
    const [i, j] = contact;
    const { gm } = after;
    const [into, gone] = i > 0 && (gm[j] ?? 0) > (gm[i] ?? 0) ? [j, i] : [i, j];
    const lost = bodies[gone];
    if (!lost) break;
    events.push({
      type: into === 0 && lost.thrown ? 'fell' : 'crash',
      body: lost,
      into: bodies[into],
    });
    now = {
      ...now,
      system: merge(after, into, gone),
      bodies: bodies.flatMap((body, k) => {
        if (k === gone) return [];
        // Together they fill as much room as both did apart.
        return k === into
          ? [{ ...body, radius: Math.cbrt(body.radius ** 3 + lost.radius ** 3) }]
          : [body];
      }),
    };
  }

  const bodies = now.bodies.map((body, i): Body => {
    if (i === 0) return body;
    const more = drawn.get(body.id) ?? [];
    const path = more.length > 0 ? [...body.path, ...more].slice(-3 * PATH_LENGTH) : body.path;
    const next = { ...body, path };
    if (body.thrown && !body.told && Math.abs(body.turned) >= 2 * Math.PI) {
      next.told = true;
      events.push({ type: 'around', body });
    }
    if (!body.leaving && apart(now.system.position, i) > 3 * body.from && escaping(now.system, i)) {
      next.leaving = true;
      events.push({ type: body.thrown ? 'away' : 'lost', body });
    }
    return next;
  });
  const passed = now.time - from.time;
  return { after: letGo({ ...now, bodies }), events, passed };
}

/** Stop following what left long ago. Out there it no longer matters to the rest. */
function letGo(from: Sandbox): Sandbox {
  const { system: old, bodies } = from;
  const kept = bodies.map((body, i) => !(body.leaving && apart(old.position, i) > LET_GO));
  if (kept.every(Boolean)) return from;
  return {
    ...from,
    system: system(
      bodiesOf(old).filter((_, i) => kept[i]),
      old.light,
    ),
    bodies: bodies.filter((_, i) => kept[i]),
  };
}
