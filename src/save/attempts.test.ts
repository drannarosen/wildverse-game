import { afterEach, expect, test, vi } from 'vitest';
import { stamp } from './attempts';

afterEach(() => vi.useRealTimers());

test('a try made after the clock was set back still comes after the ones before it', () => {
  vi.useFakeTimers();
  vi.setSystemTime('2027-01-02T10:00:00Z');
  const before = [stamp(), stamp()];
  vi.setSystemTime('2026-12-25T10:00:00Z');
  const after = [stamp(), stamp()];
  const ids = [...before, ...after].map(({ id }) => id);
  expect([...ids].sort()).toEqual(ids);
  // The time that a grown-up reads is what the clock said.
  expect(after[0]?.at).toBe('2026-12-25T10:00:00.000Z');
});
