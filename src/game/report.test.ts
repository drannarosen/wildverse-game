import { expect, test } from 'vitest';
import { blasterLevels } from '../content/blasterLevels';
import { levelsOf } from '../content/forgeLevels';
import { heightLevels } from '../content/marsLevels';
import { lapsLevels, ringLevels } from '../content/rhythmLevels';
import { skillNotes } from '../content/skillNotes';
import { soundLevels } from '../content/soundLevels';
import { pilots } from './mission';
import { inWords, reportOn } from './report';

const row = (n: number, more: Record<string, unknown>) => ({
  id: `2026-12-25T10:00:${String(n).padStart(2, '0')}.000Z-a`,
  at: '2026-12-25T10:00:00.000Z',
  ...{ pilot: 'grant', level: 0, misses: 0, hinted: false, ms: 5, finished: null },
  ...more,
});
const climb = (n: number, from: number, to: number, went: number, more = {}) =>
  row(n, {
    ...{ skill: 'heights', place: 'olympus', from, to, shown: true },
    ...{ answer: { tens: 0, ones: went }, ...more },
  });
const fours = (n: number, goal: number, more = {}) =>
  row(n, {
    ...{ skill: 'nuclei', goal: [goal], start: [], answer: Array(goal / 4).fill(4) },
    ...{ together: false, ...more },
  });

test('every level has its own words, and something to do together', () => {
  for (const pilot of pilots) {
    const counts = {
      counting: levelsOf('counting').length,
      nuclei: levelsOf('nuclei').length,
      patterns: ringLevels.length,
      multiples: lapsLevels[pilot].length,
      heights: heightLevels[pilot].length,
      sounds: soundLevels[pilot].length,
      totals: blasterLevels[pilot].length,
    };
    for (const [skill, count] of Object.entries(counts)) {
      const { levels, together } = skillNotes[skill as keyof typeof counts][pilot];
      expect(levels.length, `${pilot} ${skill}`).toBe(count);
      expect(new Set(levels).size).toBe(count);
      for (let level = 0; level < count; level++) {
        expect(together.find(({ upTo }) => level <= upTo)?.idea, `${skill} ${level}`).toBeTruthy();
      }
    }
  }
});

test('with nothing saved there is nothing to say', () => {
  expect(reportOn('grant', [])).toEqual([]);
  // Nor from what cannot be read, or has not been solved.
  expect(reportOn('grant', [{ id: 'x' }, climb(1, 3, 9, 4)])).toEqual([]);
});

test('it says what he can do, what comes next and what took him longest', () => {
  const rows = [
    climb(1, 3, 9, 6),
    climb(2, 8, 15, 6, { level: 1 }),
    climb(3, 8, 15, 7, { level: 1, misses: 1 }),
    climb(4, 4, 11, 7, { level: 0 }),
  ];
  expect(reportOn('grant', rows)).toEqual([
    expect.objectContaining({
      ...{ skill: 'heights', place: 'Mars', finding: true, hard: 'from 8 to 15' },
      easy: skillNotes.heights.grant.levels[0],
      now: skillNotes.heights.grant.levels[1],
      // Problems, not tries: the one he missed counts once.
      last: { right: 2, of: 3 },
    }),
  ]);
  // Nothing of it is his brother's.
  expect(reportOn('hayes', rows)).toEqual([]);
});

test('the game he played last comes first, and the easy fusion with his brother is left out', () => {
  const rows = [fours(1, 12), climb(2, 3, 9, 6), fours(3, 12, { together: true })];
  expect(reportOn('grant', rows).map(({ skill }) => skill)).toEqual(['heights', 'nuclei']);
  // The order of the list does not matter, as after two devices have been joined.
  expect(reportOn('grant', rows.toReversed())).toEqual(reportOn('grant', rows));
});

test('each kind of problem can be said in words', () => {
  const said = (more: Record<string, unknown>) => inWords(row(1, more) as never);
  const nuclei = { skill: 'nuclei', goal: [28], start: [4] };
  expect(said({ ...nuclei, slots: { count: 2, same: true } })).toBe('4 + 2 × ? = 28');
  expect(said({ ...nuclei, start: [], slots: { count: 3, same: false } })).toBe(
    '28 with exactly 3 pieces',
  );
  expect(said({ ...nuclei, goal: [12, 12], start: [20] })).toBe('20 + ? = 12 + 12');
  expect(said({ skill: 'counting', goal: [5], start: [1, 1, 1] })).toBe('from 3 to 5');
  expect(said({ skill: 'counting', goal: [3, 2], start: [] })).toBe('3 and 2 together');
  expect(said({ skill: 'heights', from: -4, to: 2 })).toBe('from minus 4 to 2');
  expect(said({ skill: 'multiples', every: [3], beat: 15 })).toBe('how many steps of 3 make 15');
  expect(said({ skill: 'multiples', every: [3, 4] })).toBe(
    'where steps of 3 and 4 first meet, at 12',
  );
  expect(said({ skill: 'multiples', every: [2, 3, 4], meeting: 2 })).toBe(
    'where steps of 2, 3 and 4 meet again, at 24',
  );
  expect(said({ skill: 'patterns', unit: [0, 1, 1], empty: [4, 5] })).toBe(
    'a pattern of 3 bells with 2 missing',
  );
  const pod = { skill: 'sounds', part: 'rhyme', word: 'moon', choices: ['mug', 'spoon', 'key'] };
  expect(said(pod)).toBe('the rhyme of moon and spoon');
  const totals = { skill: 'totals', op: 'add', goal: 10, rocks: [7, 3, 5] };
  expect(said(totals)).toBe('numbers that make 10');
  expect(said({ ...totals, slots: 2, rocks: [14, -4] })).toBe(
    'two numbers that make 10, with taking away',
  );
  expect(said({ ...totals, op: 'times', goal: 12 })).toBe('numbers that multiply to 12');
});
