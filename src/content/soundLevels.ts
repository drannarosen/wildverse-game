import type { PilotId } from '../game/mission';
import { seededRandom } from '../game/random';
import type { SoundProblem } from '../game/sounds';
import { alike, isShort, nearly, type Part, partOf, soundsOf, type Word, words } from './words';

type Rule = {
  /** How many to choose from. */
  of: 2 | 3;
  /** Which words he is asked about, and which answers will do. Every word, if left out. */
  ask?: (word: Word) => boolean;
  /** One of the others is alike in this part, so that it tempts him. */
  trap?: Part;
};

/** How many times each word is asked with the same answer, among others each time. */
const VARIETY = 3;

/** The words that are asked about in this part, in ways that can be heard. */
const canAsk: Record<Part, (word: Word) => boolean> = {
  rhyme: (word) => partOf(word, 'rhyme') !== null,
  // A first sound that stands alone, unlike those of star and plum.
  first: (word) => !/^.[^aāäeēiōôoə]/u.test(soundsOf(word).slice(0, 2).join('').replace('SH', 'S')),
  // The Common Core leaves out words that end in l, r and x.
  last: (word) => isShort(word) && !['l', 'r'].includes(partOf(word, 'last') ?? ''),
  middle: (word) => isShort(word) && !['l', 'r'].includes(partOf(word, 'last') ?? ''),
};

/**
 * Every pair that fits, each with several sets of others. An answer that also rhymes would give
 * itself away when a single sound is asked for. The others may not be so near that a grown-up
 * with another accent would call them right.
 */
function level(part: Part, { of, ask = () => true, trap }: Rule): SoundProblem[] {
  const random = seededRandom(part.length * 100 + of * 10 + (trap?.length ?? 0));
  const asked = words.filter((word) => canAsk[part](word) && ask(word));
  const pairs = asked.flatMap((word) =>
    asked
      .filter((answer) => answer !== word && alike(word, answer, part))
      .filter((answer) => part === 'rhyme' || !alike(word, answer, 'rhyme'))
      .map((answer) => ({ word, answer })),
  );
  const problems: SoundProblem[] = [];
  for (const { word, answer } of pairs) {
    const others = words.filter((one) => one !== word && !nearly(word, one, part));
    const tempts = trap ? others.filter((one) => alike(word, one, trap)) : [];
    if (trap && tempts.length === 0) continue;
    const seen = new Set<string>();
    for (let i = 0; i < VARIETY; i++) {
      const take = (from: Word[]) => from[Math.floor(random() * from.length)] as Word;
      const wrong = trap ? [take(tempts)] : [];
      while (wrong.length < of) {
        const one = take(others.filter((other) => !wrong.includes(other)));
        // Without a trap, nothing else in it is like the word.
        const tempting = (['rhyme', 'first'] as const).some((part) => alike(word, one, part));
        if (!tempting) wrong.push(one);
      }
      const name = [...wrong].sort().join();
      if (seen.has(name)) continue;
      seen.add(name);
      // The answer stands in each place equally often.
      problems.push({
        part,
        word,
        choices: wrong.toSpliced(problems.length % (of + 1), 0, answer),
      });
    }
  }
  return problems;
}

/** Sounds that can be drawn out: mmm, sss, rrr, lll. */
const drawnOut = (word: Word) => ['m', 's', 'r', 'l'].includes(partOf(word, 'first') ?? '');

/**
 * The order of the US Common Core for kindergarten (RF.K.2): rhymes, then the first sound, and the
 * middle and last sounds of short words, but not those that end in l, r or x.
 * https://www.thecorestandards.org/ELA-Literacy/RF/K/
 */
const rhymes = [level('rhyme', { of: 2 }), level('rhyme', { of: 3 })];
/** One of the others begins as the word does, so he has to hear the end. */
const rhymesWithTrap = level('rhyme', { of: 3, trap: 'first' });
const firsts = [level('first', { of: 2, ask: drawnOut }), level('first', { of: 3 })];
/** One of the others rhymes with the word. */
const firstsWithTrap = level('first', { of: 3, trap: 'rhyme' });
/** Then one that begins as the word does. */
const lasts = [level('last', { of: 3 }), level('last', { of: 3, trap: 'first' })];
const middles = [level('middle', { of: 3 }), level('middle', { of: 3, trap: 'first' })];

export const soundLevels: Record<PilotId, SoundProblem[][]> = {
  hayes: [...rhymes, rhymesWithTrap, ...firsts, firstsWithTrap, ...lasts, ...middles],
  grant: [rhymesWithTrap, firstsWithTrap, ...lasts, ...middles],
};
