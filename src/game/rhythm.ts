/**
 * The rules of Orbit Rhythm. A world rings a bell as it goes round, so a lap is a pattern that
 * repeats, and worlds with different laps ring together only on some beats.
 */

/** A moon plays the bells that hang round its orbit. Some places are empty. */
export type RingProblem = {
  /** What repeats, as numbers that stand for bells: [0, 1, 1] is A B B. */
  unit: number[];
  /** How many places there are round the orbit: a whole number of units. */
  places: number;
  empty: number[];
  /** The bells he can choose from. */
  bells: number[];
};

export type Ring = {
  problem: RingProblem;
  /** What he has hung in each of the empty places. */
  hung: (number | null)[];
  outcome: 'choosing' | 'gaps' | 'wrong' | 'right';
  /** The places whose bell broke the pattern on the last lap. */
  wrong: number[];
  misses: number;
};

export type RingEvent =
  | { type: 'hang'; bell: number }
  | { type: 'takeBack'; place: number }
  | { type: 'send' }
  | { type: 'settle' };

export const newRing = (problem: RingProblem): Ring => ({
  problem,
  hung: problem.empty.map(() => null),
  outcome: 'choosing',
  wrong: [],
  misses: 0,
});

/** The bell that carries the pattern on. */
export const bellFor = ({ unit }: RingProblem, place: number) => unit[place % unit.length] ?? 0;

/** Do these bells, all the way round, repeat something no longer than half of them? */
const repeats = (bells: number[]) =>
  bells.some(
    (_, unit) =>
      unit > 0 &&
      unit <= bells.length / 2 &&
      bells.length % unit === 0 &&
      bells.every((bell, place) => bell === bells[place % unit]),
  );

/** Is there only one way to fill the empty places that repeats? */
export function hasOneWay(problem: RingProblem): boolean {
  const whole = Array.from({ length: problem.places }, (_, place) => bellFor(problem, place));
  const ways = problem.empty.reduce(
    (all, place) => all.flatMap((ring) => problem.bells.map((bell) => ring.with(place, bell))),
    [whole],
  );
  return ways.filter(repeats).length === 1;
}

/** Every place in the order the moon meets them. */
export const bellsAround = ({ problem, hung }: Ring) =>
  Array.from({ length: problem.places }, (_, place) => {
    const index = problem.empty.indexOf(place);
    return index < 0 ? bellFor(problem, place) : (hung[index] ?? null);
  });

/** Bells that broke the pattern fall off, and the others stay. */
function dropWrong(ring: Ring): Ring {
  if (ring.outcome === 'choosing') return ring;
  const { empty } = ring.problem;
  const hung = ring.hung.map((bell, i) => (ring.wrong.includes(empty[i] ?? -1) ? null : bell));
  return { ...ring, hung, outcome: 'choosing', wrong: [] };
}

export function ringStep(before: Ring, event: RingEvent): Ring {
  if (before.outcome === 'right') return before;
  // A child never has to wait: touching anything finishes the fall first.
  const ring = dropWrong(before);
  const { problem, hung } = ring;
  switch (event.type) {
    case 'settle':
      return ring;
    case 'hang': {
      const next = hung.indexOf(null);
      if (next < 0 || !problem.bells.includes(event.bell)) return ring;
      return { ...ring, hung: hung.with(next, event.bell) };
    }
    case 'takeBack': {
      const index = problem.empty.indexOf(event.place);
      return index < 0 ? ring : { ...ring, hung: hung.with(index, null) };
    }
    case 'send': {
      const wrong = problem.empty.filter((place, i) => {
        const bell = hung[i] ?? null;
        return bell !== null && bell !== bellFor(problem, place);
      });
      if (wrong.length === 0 && !hung.includes(null)) return { ...ring, outcome: 'right' };
      // With places still empty he is only listening, which is never a miss.
      if (wrong.length === 0) return { ...ring, outcome: 'gaps' };
      return { ...ring, outcome: 'wrong', wrong, misses: ring.misses + 1 };
    }
  }
}

/** Worlds that start together. How many laps does each need, for all to ring on one beat? */
export type LapsProblem = {
  /** How many beats each world takes for a lap. */
  every: number[];
  /** Ring on this beat. Left out, he has to find where they meet. */
  beat?: number;
  /** Which of their meetings it is, if not the first. */
  meeting?: number;
  /** Asked as hops along the line, for a boy who does not count in laps yet. */
  hops?: true;
  /** Is the line of beats shown while he chooses, or only as the worlds go round? */
  shown: boolean;
};

export type Laps = {
  problem: LapsProblem;
  laps: number[];
  /**
   * `still` is with a world that has no laps yet. `apart` is not all ringing on one beat. `early`
   * and `late` are together, on another one.
   */
  outcome: 'choosing' | 'still' | 'apart' | 'early' | 'late' | 'right';
  misses: number;
};

export type LapsEvent =
  { type: 'lap'; world: number } | { type: 'takeBack'; world: number } | { type: 'send' };

/** How long the line of beats is. Every answer is on it. */
export const BEATS = 24;

const common = (a: number, b: number): number => (b === 0 ? a : common(b, a % b));
const together = (every: number[]) => every.reduce((a, b) => (a * b) / common(a, b), 1);

export const meetingBeat = ({ every, beat, meeting = 1 }: LapsProblem) =>
  beat ?? together(every) * meeting;

export const newLaps = (problem: LapsProblem): Laps => ({
  problem,
  laps: problem.every.map(() => 0),
  outcome: 'choosing',
  misses: 0,
});

/** The beat on which this world rings at the end of its laps. */
export const beatOf = ({ problem, laps }: Laps, world: number) =>
  (problem.every[world] ?? 0) * (laps[world] ?? 0);

/** After two misses the line of beats comes out, whatever the level. */
export const showsBeats = ({ problem, misses }: Laps) => problem.shown || misses >= 2;

export function lapsStep(state: Laps, event: LapsEvent): Laps {
  if (state.outcome === 'right') return state;
  const { problem, laps } = state;
  if (event.type === 'send') {
    // With a world standing still he is only trying it out, which is never a miss.
    if (laps.includes(0)) return { ...state, outcome: 'still' };
    const beats = laps.map((_, world) => beatOf(state, world));
    const [first = 0] = beats;
    const goal = meetingBeat(problem);
    if (beats.every((beat) => beat === goal)) return { ...state, outcome: 'right' };
    const apart = beats.some((beat) => beat !== first);
    const outcome = apart ? 'apart' : first < goal ? 'early' : 'late';
    return { ...state, outcome, misses: state.misses + 1 };
  }
  const { world } = event;
  const count = (laps[world] ?? 0) + (event.type === 'lap' ? 1 : -1);
  const fits = count >= 0 && count * (problem.every[world] ?? Number.POSITIVE_INFINITY) <= BEATS;
  return { ...state, laps: fits ? laps.with(world, count) : laps, outcome: 'choosing' };
}
