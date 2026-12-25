import { z } from 'zod';
import { type Word, words } from '../content/words';

/** How many of something, for each thing there is. */
const counts = z.array(z.number().int().positive());

/** What is kept about every try, in every game. */
const anyTry = z.object({
  /** The time, then random letters. In order of id is in the order of the tries, though the clock be set back. */
  id: z.string().min(1),
  at: z.iso.datetime(),
  pilot: z.enum(['hayes', 'grant']),
  level: z.number().int().nonnegative(),
  /** Wrong tries at this problem before this one. */
  misses: z.number().int().nonnegative(),
  /** Did a quiet spell bring a hint during this problem? */
  hinted: z.boolean(),
  /** Since the problem appeared or his last try. It includes any time away from the screen. */
  ms: z.number().int().nonnegative(),
});

/** One press of Fuse in Star Forge, right or wrong. */
const forgeTry = anyTry.extend({
  skill: z.enum(['counting', 'nuclei']),
  goal: counts,
  start: counts,
  /** Only harder problems ask for a number of pieces. */
  slots: z.object({ count: z.number().int().positive(), same: z.boolean() }).optional(),
  /** What he had loaded when he pressed Fuse. */
  answer: counts,
  /** Was his brother in the star with him? */
  together: z.boolean(),
  /** Did this try complete a boy's flight, or wake the star? */
  finished: z.enum(['flight', 'star']).nullable(),
});

const bell = z.number().int().nonnegative();

/** One lap of Io with a bell in every place, or with a wrong one. */
const bellTry = anyTry.extend({
  skill: z.literal('patterns'),
  unit: z.array(bell),
  places: z.number().int().positive(),
  empty: z.array(z.number().int().nonnegative()),
  /** What he hung in each empty place. */
  answer: z.array(bell.nullable()),
  /** Did this try complete a boy's flight? */
  finished: z.enum(['flight']).nullable(),
});

/** One flight of TRAPPIST-1's worlds, with laps for all of them. */
const lapsTry = anyTry.extend({
  skill: z.literal('multiples'),
  /** How many beats each world takes for a lap. */
  every: counts,
  /** The beat he was given, or which of their meetings he had to find. */
  beat: z.number().int().positive().optional(),
  meeting: z.number().int().positive().optional(),
  /** Was the line of beats in view from the start? */
  shown: z.boolean(),
  /** The laps he gave each world. */
  answer: counts,
  finished: z.enum(['flight']).nullable(),
});

/** One flight at Mars, with somewhere to go. Heights are in km. */
const heightTry = anyTry.extend({
  skill: z.literal('heights'),
  place: z.enum(['elysium', 'olympus', 'hellas']),
  from: z.number().int(),
  to: z.number().int(),
  /** Was the ruler in view from the start? */
  shown: z.boolean(),
  /** The hops he set. Those that go down are below zero. */
  answer: z.object({ tens: z.number().int(), ones: z.number().int() }),
  finished: z.enum(['flight']).nullable(),
});

const word = z.enum(words as [Word, ...Word[]]);

/** One answer sent to the lost pod, with a word picked. */
const soundTry = anyTry.extend({
  skill: z.literal('sounds'),
  /** What he listened for, in which word, and what he could answer. */
  part: z.enum(['rhyme', 'first', 'last', 'middle']),
  word,
  choices: z.array(word),
  answer: word,
  finished: z.enum(['flight']).nullable(),
});

/** One shot or slip at Nova Blaster, the arcade machine. `misses` counts slips at this gold number. */
const blasterTry = anyTry.extend({
  skill: z.literal('totals'),
  op: z.enum(['add', 'times']),
  goal: z.number().int().positive(),
  slots: z.number().int().positive().optional(),
  /** Every number that was on the screen, and those he joined. Below zero takes away. */
  rocks: z.array(z.number().int()),
  answer: z.array(z.number().int()),
  /** Slips so far in this wave, and whether this shot was its last. */
  slips: z.number().int().nonnegative(),
  cleared: z.boolean(),
  finished: z.enum(['flight']).nullable(),
});

/**
 * The list of these is the whole save: levels and the state of the star are worked out from it,
 * so a better way to choose levels can use the old history.
 */
export const attemptSchema = z.discriminatedUnion('skill', [
  forgeTry,
  bellTry,
  lapsTry,
  heightTry,
  soundTry,
  blasterTry,
]);

export type ForgeTry = z.infer<typeof forgeTry>;
export type BellTry = z.infer<typeof bellTry>;
export type LapsTry = z.infer<typeof lapsTry>;
export type HeightTry = z.infer<typeof heightTry>;
export type SoundTry = z.infer<typeof soundTry>;
export type BlasterTry = z.infer<typeof blasterTry>;
export type Attempt = z.infer<typeof attemptSchema>;
