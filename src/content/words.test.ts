import { expect, test } from 'vitest';
import { fits } from '../game/sounds';
import { soundLevels } from './soundLevels';
import { alike, isShort, nearly, partOf, soundsOf, words } from './words';

const problems = soundLevels.hayes.flat();
const nameOf = ({ part, word }: (typeof problems)[number]) => `${part} of ${word}`;

test('words rhyme when they sound alike from the vowel on, however they are spelled', () => {
  expect(alike('moon', 'spoon', 'rhyme')).toBe(true);
  expect(alike('sun', 'bun', 'rhyme')).toBe(true);
  // The same letters, or the same last sound, are not enough.
  expect(alike('moon', 'sun', 'rhyme')).toBe(false);
  expect(alike('book', 'spoon', 'middle')).toBe(false);
  expect(alike('car', 'key', 'first')).toBe(true);
  expect(partOf('lemon', 'rhyme')).toBe(null);
});

test('in every puzzle exactly one answer fits, and nothing is offered twice', () => {
  for (const problem of problems) {
    const { word, choices } = problem;
    expect(choices.filter((choice) => fits(problem, choice)).length, nameOf(problem)).toBe(1);
    expect(new Set([word, ...choices]).size, nameOf(problem)).toBe(choices.length + 1);
  }
});

test('when single sounds are asked for, the answer does not rhyme, so a rhyme cannot give it away', () => {
  for (const problem of problems.filter(({ part }) => part !== 'rhyme')) {
    const answer = problem.choices.find((choice) => fits(problem, choice));
    expect(answer && alike(problem.word, answer, 'rhyme'), nameOf(problem)).toBe(false);
  }
});

test('first sounds stand alone, and middle and last ones are asked only of short words', () => {
  for (const problem of problems) {
    const { part, word, choices } = problem;
    const pair = [word, ...choices.filter((choice) => fits(problem, choice))];
    for (const one of pair) {
      if (part === 'first') expect(soundsOf(one)[1], one).toMatch(/^[aāäeēiōôoə]/);
      if (part === 'middle' || part === 'last') {
        expect(isShort(one), one).toBe(true);
        expect(['l', 'r'], one).not.toContain(soundsOf(one)[2]);
      }
    }
  }
});

test('where the answer stands gives nothing away, and every word is used', () => {
  for (const level of soundLevels.hayes) {
    const places = level.map((problem) => problem.choices.findIndex((one) => fits(problem, one)));
    for (const place of new Set(places)) {
      expect(places.filter((one) => one === place).length).toBeLessThanOrEqual(level.length / 2);
    }
  }
  expect(new Set(problems.flatMap(({ word, choices }) => [word, ...choices]))).toEqual(
    new Set(words),
  );
});

test('nothing else on offer is so near that another accent would make it right', () => {
  for (const problem of problems) {
    for (const choice of problem.choices.filter((one) => !fits(problem, one))) {
      expect(nearly(problem.word, choice, problem.part), `${nameOf(problem)}, ${choice}`).toBe(
        false,
      );
    }
  }
  // In much of the American West these two vowels are one.
  expect(nearly('rock', 'ball', 'middle')).toBe(true);
  expect(nearly('sun', 'drum', 'rhyme')).toBe(true);
  expect(nearly('sun', 'moon', 'middle')).toBe(false);
});

test('every level has many problems, so that he learns to hear and not to remember', () => {
  for (const [i, level] of soundLevels.hayes.entries()) {
    expect(new Set(level.map((one) => JSON.stringify(one))).size, `level ${i}`).toBe(level.length);
    expect(level.length, `level ${i}`).toBeGreaterThanOrEqual(12);
  }
});
