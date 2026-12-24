/**
 * The things that Signal Decoder says and shows, each with its sounds. The sounds are written as in
 * the New Oxford American Dictionary, which comes with macOS. A drawn-out "oo" is one sound.
 */
const sounds = {
  ball: 'b ô l',
  bat: 'b a t',
  bell: 'b e l',
  boat: 'b ō t',
  bone: 'b ō n',
  book: 'b o͝o k',
  bun: 'b ə n',
  cake: 'k ā k',
  can: 'k a n',
  car: 'k ä r',
  clock: 'k l ä k',
  cone: 'k ō n',
  drum: 'd r ə m',
  hat: 'h a t',
  jar: 'j ä r',
  key: 'k ē',
  leaf: 'l ē f',
  lemon: 'l e m ə n',
  moon: 'm o͞o n',
  mug: 'm ə ɡ',
  pan: 'p a n',
  plum: 'p l ə m',
  ring: 'r i NG',
  rock: 'r ä k',
  shell: 'SH e l',
  sock: 's ä k',
  spoon: 's p o͞o n',
  star: 's t ä r',
  sun: 's ə n',
} as const;

export type Word = keyof typeof sounds;
export const words = Object.keys(sounds) as Word[];

export const soundsOf = (word: Word): string[] => sounds[word].split(' ');

const VOWELS = ['a', 'ā', 'ä', 'e', 'ē', 'i', 'ō', 'ô', 'o͞o', 'o͝o', 'ə'];
const vowelsIn = (word: Word) => soundsOf(word).filter((sound) => VOWELS.includes(sound));

/** A consonant, a vowel and a consonant: the words whose middle and last sounds are asked for. */
export const isShort = (word: Word) =>
  soundsOf(word).length === 3 && VOWELS.includes(soundsOf(word)[1] ?? '');

/** What he listens for. */
export type Part = 'rhyme' | 'first' | 'last' | 'middle';

/** That part of a word, or nothing if it cannot be asked for in this one. */
export function partOf(word: Word, part: Part): string | null {
  const all = soundsOf(word);
  switch (part) {
    // All that is said from the vowel on. Longer words would need to say where the stress is.
    case 'rhyme':
      return vowelsIn(word).length === 1
        ? all.slice(all.findIndex((sound) => VOWELS.includes(sound))).join(' ')
        : null;
    case 'first':
      return all[0] ?? null;
    case 'last':
      return all.at(-1) ?? null;
    case 'middle':
      return isShort(word) ? (all[1] ?? null) : null;
  }
}

export const alike = (a: Word, b: Word, part: Part) =>
  partOf(a, part) !== null && partOf(a, part) === partOf(b, part);

/**
 * Sounds that are easily taken for one another, or that are one sound in some accents: in much of
 * the American West the vowels of rock and ball are the same. A design guess, for sets of choices.
 */
const NEAR = [
  ['ä', 'ô'],
  ['ä', 'ə'],
  ['a', 'e'],
  ['e', 'i'],
  ['o͞o', 'o͝o'],
  ['o͝o', 'ə'],
  ['m', 'n', 'NG'],
  ['p', 'b'],
  ['t', 'd'],
  ['k', 'ɡ'],
  ['s', 'SH'],
];
const near = (a: string, b: string) =>
  a === b || NEAR.some((group) => group.includes(a) && group.includes(b));

/** Are they alike in this part, or so close that a careful ear could say so? */
export function nearly(a: Word, b: Word, part: Part): boolean {
  const [one, other] = [partOf(a, part)?.split(' '), partOf(b, part)?.split(' ')];
  if (!one || !other) return false;
  return one.length === other.length && one.every((sound, i) => near(sound, other[i] ?? ''));
}
