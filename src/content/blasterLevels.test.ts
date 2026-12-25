import { expect, test } from 'vitest';
import { attemptSchema } from '../learning/attempt';
import { blasterLevels } from './blasterLevels';

/** The first gold numbers of each level, as they were on 2026-12-24, when games were first saved. */
const saved = [
  '10 10 10 10',
  '11 14 17 13',
  '10 14 18 13',
  '60 80 100 70',
  '3 6 9 5',
  '30 60 50 40',
  '7 11 15 10',
  '8 15 20 12',
  '21 40 72 36',
];

test('a level keeps its number for ever, because saved games name it by that', () => {
  const firsts = (levels: (typeof blasterLevels)['grant']) =>
    levels.map(([wave]) => wave?.goals.join(' '));
  expect(firsts(blasterLevels.grant).slice(0, 9)).toEqual(saved);
  expect(firsts(blasterLevels.hayes).slice(0, 12)).toEqual([
    '3 3 3 3',
    '5 5 5 5',
    '5 5 5 5',
    ...saved,
  ]);
});

test('a shot saved by the first Nova Blaster can still be read', () => {
  const shot = {
    ...{ id: 'a', at: '2026-12-24T18:00:00.000Z', pilot: 'grant', together: false },
    ...{ skill: 'totals', level: 0, op: 'add', goal: 10, rocks: [7, 3, 5, 5, 2, 9, 1] },
    ...{ answer: [7, 3], misses: 0, slips: 0, cleared: false, finished: null },
    ...{ review: false, hinted: false, ms: 1200 },
  };
  expect(attemptSchema.parse(shot)).toMatchObject({ skill: 'totals', answer: [7, 3] });
});
