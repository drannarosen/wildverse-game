import type { Attempt } from '../learning/attempt';

export type Skill = Attempt['skill'];

/** For grown-ups: what a boy does at one level, to follow "He is learning to". */
type Notes = {
  /** Where in the game it is, and what it is about. */
  place: string;
  about: string;
  /** One for each level, easiest first, in the order of the game's own levels. */
  levels: string[];
  /** Something to do together away from the screen, and up to which level it suits. */
  together: { upTo: number; idea: string }[];
};

const laps = [
  'count in steps of two, three or four along a line',
  'count in steps in his head, such as how many threes make fifteen',
  'find the first number that two steps both land on, with the line',
  'find where threes and fours, or fours and sixes, first meet, with the line',
  'find where two steps first meet, without the line',
  'find the first number that three steps all land on',
  'find the second number that two steps both land on',
  'find the second number that three steps all land on',
];
const heights = [
  'add and take away up to 14, with a ruler',
  'go over the ten in his head, such as from 8 to 15',
  'add and take away more than ten in his head, up to 21',
  'count below zero, with a ruler',
  'start or stop at a number below zero, in his head',
  'go across zero, such as from minus 4 to 2',
  'go between two numbers below zero',
];
const letters = [
  'hear a rhyme when another word starts the same',
  'hear the first sound when another word rhymes',
  'hear the last sound of a short word',
  'hear the last sound when another word starts the same',
  'hear the sound in the middle of a short word',
  'hear the middle sound when another word starts the same',
];

const totals = [
  'find numbers that make 8, 9 or 10',
  'find numbers that make up to 17, in his head',
  'make a number with exactly three others',
  'put tens together, up to 100',
  'take away to come to a number, such as 14 and minus 6',
  'add numbers like 26 and 14, whose ones make ten',
  'add and take away with three numbers',
  'multiply small numbers, up to 20',
  'multiply numbers up to 9 times 9',
];

const steps = [
  {
    upTo: 2,
    idea: 'Climb the stairs two at a time and say the numbers: two, four, six. Then try threes on a pavement.',
  },
  {
    upTo: 99,
    idea: 'One of you claps on every third count, the other on every fourth. Guess when you will clap together, and try it.',
  },
];
const climbs = [
  {
    upTo: 4,
    idea: 'Count the stairs as you climb. Stop on one, name another, and ask how many steps there are to it.',
  },
  {
    upTo: 8,
    idea: 'Throw two dice and add them by filling up the ten first: 8 and 5 is 8 and 2, and 3 more.',
  },
  {
    upTo: 99,
    idea: 'Call the ground floor zero. Draw the floors above it and the cellars below, and ride a toy up and down.',
  },
];
const listening = [
  {
    upTo: 2,
    idea: 'Say a word at the table, and take turns to find another that rhymes. Silly ones count.',
  },
  { upTo: 5, idea: 'Play I spy with sounds, not letters: something that starts with mmm.' },
  {
    upTo: 99,
    idea: 'Say a short word slowly, like a robot: c, a, t. He says it fast. Then he is the robot.',
  },
];
const pairs = [
  {
    upTo: 3,
    idea: 'Lay out playing cards from ace to nine. Take turns to pick up any that make ten.',
  },
  {
    upTo: 9,
    idea: 'Each of you turns over three cards. Add or take away: who can make a number nearest to ten?',
  },
  {
    upTo: 99,
    idea: 'Look for rows of things to multiply: eggs in a box, panes in a window, squares of chocolate.',
  },
];
/** The same ideas for a list of levels that begins further on. */
const after = (skipped: number, ideas: Notes['together']) =>
  ideas.map(({ upTo, idea }) => ({ upTo: upTo - skipped, idea })).filter(({ upTo }) => upTo >= 0);

const both = (notes: Notes) => ({ hayes: notes, grant: notes });

export const skillNotes: Record<Skill, Record<Attempt['pilot'], Notes>> = {
  counting: both({
    place: 'The star',
    about: 'counting and adding',
    levels: [
      'count up to 3, with a place for each',
      'count up to 5, with a place for each',
      'count out up to 5',
      'count out up to 10',
      'put two groups together, up to 5',
      'go on from what is there, up to 5',
      'go on from what is there, up to 9',
      'make ten',
      'see a number like 14 as ten and four',
    ],
    together: [
      {
        upTo: 3,
        idea: 'Let him lay the table: how many forks, and how many more if a guest comes?',
      },
      {
        upTo: 6,
        idea: 'Hide some of five grapes under a cup. How many are under it? Then eat them.',
      },
      { upTo: 99, idea: 'Hold up some fingers. How many more make ten?' },
    ],
  }),
  nuclei: both({
    place: 'The star',
    about: 'groups and equations',
    levels: [
      'build 12, 16 and 20 out of fours',
      'find what is missing, in fours',
      'make the same number in different ways',
      'make both sides match',
      'build a number with exactly two or three pieces',
      'share a number into equal groups',
      'do it in two steps, such as 4 and two more groups to make 28',
      'build a number with exactly four pieces',
      'make both sides match with equal groups',
    ],
    together: [
      {
        upTo: 2,
        idea: 'Count the legs of the pets together: four, eight, twelve. How many pets have 20 legs?',
      },
      {
        upTo: 5,
        idea: 'Share a bag of something fairly between three, four and six. Which leaves none over?',
      },
      {
        upTo: 99,
        idea: 'Think of a number, double it and add 4. Say what you got, and let him find your number.',
      },
    ],
  }),
  patterns: both({
    place: 'Jupiter',
    about: 'patterns',
    levels: [
      'finish a pattern of two bells',
      'fill two gaps in a pattern of two bells',
      'finish a pattern of three, such as ding dong dong',
      'fill two gaps in a pattern of three',
      'fill gaps in a pattern of three different bells',
      'hang a whole turn of a longer pattern',
      'mend a pattern with half of its bells gone',
    ],
    together: [
      { upTo: 1, idea: 'Clap and stamp in turn, and stop halfway. What comes next?' },
      {
        upTo: 99,
        idea: 'Lay a row of spoons and forks that repeats. He shuts his eyes, you take one away.',
      },
    ],
  }),
  multiples: {
    hayes: {
      place: 'TRAPPIST-1',
      about: 'counting in steps',
      levels: [
        'hop along a line to a number, up to 9',
        'hop along a line to a number, up to 16',
        ...laps,
      ],
      together: steps.map(({ upTo, idea }) => ({ upTo: upTo + 2, idea })),
    },
    grant: { place: 'TRAPPIST-1', about: 'counting in steps', levels: laps, together: steps },
  },
  heights: {
    hayes: {
      place: 'Mars',
      about: 'going up and down in numbers',
      levels: [
        'go up a few, to 4',
        'go up 3 to 5, as far as 10',
        'go down 3 or 4',
        'go up or down 6 to 8',
        'go up or down 2 or 3 in his head',
        ...heights,
      ],
      together: climbs,
    },
    grant: {
      place: 'Mars',
      about: 'going up and down in numbers',
      levels: heights,
      together: after(5, climbs),
    },
  },
  sounds: {
    hayes: {
      place: 'The lost pod',
      about: 'hearing the sounds in words',
      levels: [
        'hear which of two words rhymes',
        'hear a rhyme among more words',
        'hear a rhyme when another word starts the same',
        'hear first sounds that can be drawn out, such as mmm and sss',
        'hear any first sound',
        ...letters.slice(1),
      ],
      together: listening,
    },
    grant: {
      place: 'The lost pod',
      about: 'hearing the sounds in words',
      levels: letters,
      // A rhyme is only his first level here, and his second is about first sounds.
      together: after(4, listening).map((one, i) => (i === 0 ? { ...one, upTo: 1 } : one)),
    },
  },
  totals: {
    hayes: {
      place: 'Nova Blaster',
      about: 'numbers that make a number',
      levels: [
        'put dots together to make 3 or 4',
        'put dots together to make 5 or 6',
        'find numbers that make 5, 6 or 7',
        ...totals,
      ],
      together: pairs,
    },
    grant: {
      place: 'Nova Blaster',
      about: 'numbers that make a number',
      levels: totals,
      together: after(3, pairs),
    },
  },
};
