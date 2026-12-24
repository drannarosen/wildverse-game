import { expect, test } from 'vitest';
import { makeCopy, readCopy } from './copy';

const tryAt = (n: number) => ({
  ...{ id: `2026-12-25T10:00:0${n}.000Z-ab`, at: '2026-12-25T10:00:00.000Z' },
  ...{ pilot: 'hayes', skill: 'counting', level: 0, goal: [2], start: [], answer: [1, 1] },
  ...{ misses: 0, hinted: false, ms: 5, together: false, finished: null },
});

test('what goes out comes back the same', () => {
  const tries = [tryAt(1), tryAt(2)];
  expect(readCopy(makeCopy(tries))).toEqual({ is: 'ours', tries, unread: 0 });
  expect(readCopy(makeCopy([]))).toEqual({ is: 'ours', tries: [], unread: 0 });
});

test('something new in a try is kept, and a try of an unknown kind is only counted', () => {
  const more = { ...tryAt(1), mood: 'happy' };
  const other = { ...tryAt(2), skill: 'mirrors' };
  expect(readCopy(makeCopy([more, other]))).toEqual({ is: 'ours', tries: [more], unread: 1 });
});

test('a file that is not ours, or from a newer game, is refused', () => {
  for (const words of ['', 'hello', '[]', 'null', '{"tries":[]}', '{"game":"chess"}']) {
    expect(readCopy(words), words).toEqual({ is: 'something else' });
  }
  expect(readCopy('{"game":"wildverse","version":2,"tries":[]}')).toEqual({ is: 'newer' });
});
