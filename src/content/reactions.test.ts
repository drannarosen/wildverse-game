import { expect, test } from 'vitest';
import { type NucleusId, nuclei, reactions } from './reactions';

const total = (ids: NucleusId[], key: 'particles' | 'protons') =>
  ids.reduce((sum, id) => sum + nuclei[id][key], 0);

test.each(reactions)('$id conserves particles and charge', ({ from, to }) => {
  expect(total(to, 'particles')).toBe(total(from, 'particles'));
  expect(total(to, 'protons')).toBe(total(from, 'protons'));
});

test('reaction ids are unique', () => {
  expect(new Set(reactions.map((r) => r.id)).size).toBe(reactions.length);
});
