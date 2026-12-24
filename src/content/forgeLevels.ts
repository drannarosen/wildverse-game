import type { Problem } from '../game/forge';

export type Level = Pick<Problem, 'pieces' | 'places'> & {
  goals: Pick<Problem, 'goal' | 'start' | 'slots'>[];
};

/** Exactly this many pieces, of any kinds. */
const exactly = (count: number, goal: number) => ({
  goal: [goal],
  start: [],
  slots: { count, same: false },
});
/** This many pieces all alike, on top of what is there: start + count × ? = goal. */
const alike = (count: number, goal: number, ...start: number[]) => ({
  goal: [goal],
  start,
  slots: { count, same: true },
});
/** The same, to match two that are about to meet: start + count × ? = goal + goal. */
const balance = (count: number, goal: number[], start: number) => ({
  goal,
  start: [start],
  slots: { count, same: true },
});

/** So many are there already: `had` + ? = goal. */
const from = (had: number, goal: number) => ({ goal: [goal], start: Array<number>(had).fill(1) });
/** Two groups to put together. */
const both = (a: number, b: number) => ({ goal: [a, b], start: [] });

const upTo = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => ({ goal: [first + i], start: [] }));

/** Each skill is a list of levels, easiest first. New levels are only new entries. */
export const forgeSkills = {
  /**
   * Count hydrogen into the star, then add with it. The order follows how children come to add,
   * first by counting out every group, then by adding to a group that is there:
   * https://ies.ed.gov/ncee/rel/math-young-children/pdf/TMYC_Mod4_Solving_Basic_Problems_Developmental_Progression.pdf
   * Making ten, and teens as ten and some more, are kindergarten standards K.OA.A.4 and K.NBT.A.1:
   * https://tasks.illustrativemathematics.org/content-standards/K
   */
  counting: [
    { goals: upTo(1, 3), pieces: [1], places: true },
    { goals: upTo(2, 5), pieces: [1], places: true },
    { goals: upTo(2, 5), pieces: [1], places: false },
    { goals: upTo(4, 10), pieces: [1], places: false },
    // Two groups together: 3 + 2.
    {
      goals: [both(2, 1), both(2, 2), both(3, 1), both(3, 2), both(4, 1)],
      pieces: [1],
      places: false,
    },
    // Some are there already. Make it five, or fewer.
    {
      goals: [from(2, 3), from(2, 4), from(3, 4), from(3, 5), from(4, 5)],
      pieces: [1],
      places: false,
    },
    // The same, up to nine.
    {
      goals: [from(4, 6), from(4, 7), from(5, 8), from(6, 8), from(6, 9)],
      pieces: [1],
      places: false,
    },
    // Make ten.
    { goals: [5, 6, 7, 8, 9].map((had) => from(had, 10)), pieces: [1], places: false },
    // Ten and some more.
    { goals: [12, 13, 14, 15, 16, 18].map((goal) => from(10, goal)), pieces: [1], places: false },
  ],
  /** Build real nuclei from smaller ones. */
  nuclei: [
    // How many fours make twelve?
    {
      goals: [
        { goal: [12], start: [] },
        { goal: [16], start: [] },
        { goal: [20], start: [] },
      ],
      pieces: [4],
      places: false,
    },
    // Part of it is already there. What is missing?
    {
      goals: [
        { goal: [20], start: [12] },
        { goal: [24], start: [12] },
        { goal: [24], start: [16] },
        { goal: [28], start: [16] },
        { goal: [28], start: [12] },
      ],
      pieces: [4],
      places: false,
    },
    // Different ways to the same number.
    {
      goals: [
        { goal: [20], start: [] },
        { goal: [24], start: [] },
        { goal: [28], start: [] },
        { goal: [28], start: [4] },
      ],
      pieces: [4, 12, 16],
      places: false,
    },
    // Both sides must balance, as in the real reactions listed in reactions.ts.
    {
      goals: [
        { goal: [12, 12], start: [20] },
        { goal: [16, 16], start: [28] },
        { goal: [12, 4], start: [] },
        { goal: [16, 4], start: [] },
        { goal: [20, 4], start: [] },
        { goal: [24, 4], start: [] },
      ],
      pieces: [4, 12, 16, 20, 24, 28],
      places: false,
    },
    // Up the ladder that silicon climbs, with exactly this many pieces.
    {
      goals: [exactly(2, 32), exactly(3, 28), exactly(3, 36), exactly(3, 40), exactly(3, 44)],
      pieces: [4, 12, 16, 20],
      places: false,
    },
    // Equal groups: 3 × ? = 36.
    {
      goals: [
        alike(2, 32),
        alike(3, 36),
        alike(2, 40),
        alike(2, 48),
        alike(3, 48),
        alike(4, 48),
        alike(2, 56),
      ],
      pieces: [4, 12, 16, 20, 24, 28],
      places: false,
    },
    // Two steps: 4 + 2 × ? = 28.
    {
      goals: [
        alike(2, 28, 4),
        alike(3, 28, 16),
        alike(2, 40, 16),
        alike(3, 40, 4),
        alike(2, 44, 12),
        alike(2, 52, 20),
        alike(2, 52, 4),
        alike(3, 56, 20),
      ],
      pieces: [4, 12, 16, 20, 24, 28],
      places: false,
    },
    // Four pieces, so that he has to try one thing, and mend it.
    {
      goals: [exactly(4, 44), exactly(4, 48), exactly(4, 52), exactly(4, 56)],
      pieces: [4, 12, 16, 20],
      places: false,
    },
    // Both sides at once: 4 + 3 × ? = 36 + 4. Every right side is a real reaction.
    {
      goals: [
        balance(2, [24, 4], 4),
        balance(2, [32, 4], 12),
        balance(3, [36, 4], 4),
        balance(2, [40, 4], 12),
        balance(3, [44, 4], 12),
        balance(3, [48, 4], 4),
        balance(2, [52, 4], 16),
      ],
      pieces: [4, 12, 16, 20, 24, 28],
      places: false,
    },
  ],
} satisfies Record<string, Level[]>;

/**
 * The last great fusion, which takes both pilots. In stars heavier than about 1.3 Suns, carbon
 * helps hydrogen become helium and is itself given back: 12 + 4 = 12 + 4. So one boy brings
 * hydrogen, four for each helium, and the other builds the carbon.
 * Source: https://en.wikipedia.org/wiki/CNO_cycle
 */
export const sharedFusion = (level: Record<ForgeSkill, number>): Record<ForgeSkill, Problem> => ({
  counting: {
    goal: [level.counting >= 3 ? 8 : 4],
    start: [],
    pieces: [1],
    places: level.counting < 2,
  },
  nuclei: { goal: [12], start: level.nuclei >= 1 ? [4] : [], pieces: [4], places: false },
});

export type ForgeSkill = keyof typeof forgeSkills;

export const levelsOf = (skill: ForgeSkill): Level[] => forgeSkills[skill];
