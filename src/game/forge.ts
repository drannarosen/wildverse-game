/** The rules of the forge: load particles until they match the goal exactly, then fuse. */

export type Problem = {
  /** What to match. [12] reads as 12, and [12, 12] reads as 12 + 12. */
  goal: number[];
  /** Nuclei already in the forge, which stay there. */
  start: number[];
  /** Nuclei the child can add, as many of each as they like. */
  pieces: number[];
  /** Show an empty place for every missing particle, for matching one to one. */
  places: boolean;
  /** Harder problems say exactly how many pieces to add, and perhaps that all must be alike. */
  slots?: Slots | undefined;
};

export type Slots = { count: number; same: boolean };

/** `gaps` is the right number of particles, but in too few pieces. */
export type Outcome = 'loading' | 'short' | 'over' | 'gaps' | 'fused';

export type Forge = {
  problem: Problem;
  loaded: number[];
  outcome: Outcome;
  /** How many particles too few or too many the last try was, or how many places are empty. */
  off: number;
  misses: number;
};

export type ForgeEvent =
  { type: 'add'; piece: number } | { type: 'takeBack'; index: number } | { type: 'fuse' };

/** Enough for every goal, and as many as fit on the screen. */
export const MOST_LOADED = 12;
/** Three rows of five, with what was there from the start. */
const MOST_IN_ROWS = 15;

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export const missing = ({ problem, loaded }: Forge) =>
  sum(problem.goal) - sum(problem.start) - sum(loaded);

/** After two misses the forge shows the empty places, whatever the level. */
export const showsPlaces = (forge: Forge) => forge.problem.places || forge.misses >= 2;

/** Counting single particles, rather than building with whole nuclei. */
export const isCounting = ({ pieces }: Problem) => pieces.length === 1 && pieces[0] === 1;

/** Ten that are there from the start stand apart as a ten, so 14 is seen as ten and four. */
export const hasTen = (problem: Problem) => isCounting(problem) && problem.start.length === 10;

/** How many pieces he can add. Half a screen holds twelve, with what was there. */
export const roomFor = (problem: Problem) => {
  if (problem.slots) return problem.slots.count;
  if (hasTen(problem)) return MOST_LOADED;
  const fits = isCounting(problem) ? MOST_IN_ROWS : MOST_LOADED;
  return Math.min(MOST_LOADED, fits - problem.start.length);
};

/** How many empty places to draw: one for each piece asked for, or each particle to count. */
export const emptyPlaces = (forge: Forge) => {
  const { slots } = forge.problem;
  if (slots) return slots.count - forge.loaded.length;
  return isCounting(forge.problem) && showsPlaces(forge) ? Math.max(missing(forge), 0) : 0;
};

/** Every place in the forge, full or empty, so the drawing and the touch areas agree. */
export const placesInForge = (forge: Forge) =>
  forge.problem.start.length + forge.loaded.length + emptyPlaces(forge);

export const newForge = (problem: Problem): Forge => ({
  problem,
  loaded: [],
  outcome: 'loading',
  off: 0,
  misses: 0,
});

/** Every place has a piece, and no touch in the tray can change that. */
export const isFull = ({ problem: { slots }, loaded }: Forge) =>
  slots !== undefined && !slots.same && loaded.length >= slots.count;

/**
 * Nothing leaves the forge by itself. If what is too much flew out, he could fill it to the top and
 * fuse twice, and never count.
 */
export function forgeStep(forge: Forge, event: ForgeEvent): Forge {
  if (forge.outcome === 'fused') return forge;
  const { pieces, slots } = forge.problem;
  switch (event.type) {
    case 'add': {
      if (!pieces.includes(event.piece)) return forge;
      const { piece } = event;
      // One touch fills every place, and another kind takes their place.
      if (slots?.same) {
        return { ...forge, loaded: Array(slots.count).fill(piece), outcome: 'loading', off: 0 };
      }
      if (forge.loaded.length >= roomFor(forge.problem)) return forge;
      return { ...forge, loaded: [...forge.loaded, piece], outcome: 'loading', off: 0 };
    }
    case 'takeBack':
      return {
        ...forge,
        loaded: slots?.same ? [] : forge.loaded.filter((_, index) => index !== event.index),
        outcome: 'loading',
        off: 0,
      };
    case 'fuse': {
      const gap = missing(forge);
      const misses = forge.misses + 1;
      const empty = slots ? slots.count - forge.loaded.length : 0;
      if (gap === 0 && empty > 0) return { ...forge, outcome: 'gaps', off: empty, misses };
      if (gap === 0) return { ...forge, outcome: 'fused', off: 0 };
      return {
        ...forge,
        outcome: gap > 0 ? 'short' : 'over',
        off: Math.abs(gap),
        misses,
      };
    }
  }
}
