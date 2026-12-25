import { describe, expect, test } from 'vitest';
import { type Destination, destinations } from '../content/destinations';
import type { Attempt } from '../learning/attempt';
import type { PilotId } from './mission';
import { cheeseOf, lastTries, newcomer, nextFlight } from './nextFlight';

let clock = 0;
/** A try at this skill, later than the one before it. */
const tried = (pilot: PilotId, skill: Attempt['skill'], finished: string | null = null) =>
  ({ id: String(++clock).padStart(6, '0'), pilot, skill, finished }) as Attempt;
const skills = ['nuclei', 'patterns', 'heights', 'sounds', 'multiples'] as const;
const nothing = { last: newcomer, flown: [], pilot: null, sunSeen: false } as const;

describe('where Nova says to fly next', () => {
  test('to the star, on a first visit', () => {
    for (const pilot of [null, 'hayes', 'grant'] as const)
      expect(nextFlight({ ...nothing, pilot })).toBe('star');
  });

  test('to the star, when it waits for a brother, but not for the one who has flown', () => {
    const last = lastTries(skills.map((skill) => tried('grant', skill)));
    const half = { ...nothing, last, flown: ['grant'], sunSeen: true } as const;
    expect(nextFlight({ ...half, pilot: null })).toBe('star');
    expect(nextFlight({ ...half, pilot: 'hayes' })).toBe('star');
    expect(nextFlight({ ...half, pilot: 'grant' })).not.toBe('star');
    // Both have done their halves, and only the shared fusion is left.
    const both = { ...half, flown: ['hayes', 'grant'] } as const;
    expect(nextFlight({ ...both, pilot: 'grant' })).toBe('star');
  });

  test('to every place once, before any is picked again', () => {
    const tries: Attempt[] = [];
    const seen: Destination[] = [];
    let sunSeen = false;
    for (const _ of destinations) {
      const pick = nextFlight({ ...nothing, pilot: 'grant', last: lastTries(tries), sunSeen });
      seen.push(pick);
      if (pick === 'sun') sunSeen = true;
      const skill = { star: 'nuclei', jupiter: 'patterns', mars: 'heights' } as const;
      const more = { signal: 'sounds', trappist: 'multiples' } as const;
      if (pick !== 'sun') tries.push(tried('grant', { ...skill, ...more }[pick]));
    }
    expect(new Set(seen).size).toBe(destinations.length);
    // Then the one he left longest ago, which was the first.
    const again = nextFlight({ ...nothing, pilot: 'grant', last: lastTries(tries), sunSeen });
    expect(again).toBe(seen[0]);
  });

  test('by his own tries, and by those of both while nobody has said who he is', () => {
    const last = lastTries(skills.map((skill) => tried('grant', skill)));
    const all = { ...nothing, last, sunSeen: true };
    expect(nextFlight({ ...all, pilot: 'hayes' })).toBe('star');
    expect(nextFlight({ ...all, pilot: null })).toBe('star');
    // Grant was at the star first, then his brother went there too.
    const both = lastTries([
      ...skills.map((skill) => tried('grant', skill)),
      tried('hayes', 'counting'),
    ]);
    expect(nextFlight({ ...all, last: both, pilot: null })).toBe('jupiter');
    expect(nextFlight({ ...all, last: both, pilot: 'grant' })).toBe('star');
  });

  test('a game at the arcade machine is no flight', () => {
    expect(lastTries([tried('grant', 'totals')])).toEqual({ hayes: {}, grant: {} });
  });
});

test('each finished game of Nova Blaster brings home a piece of cheese, for him alone', () => {
  const tries = [
    tried('grant', 'totals'),
    tried('grant', 'totals', 'flight'),
    tried('hayes', 'totals', 'flight'),
    tried('grant', 'nuclei', 'flight'),
    tried('grant', 'totals', 'flight'),
  ];
  expect(cheeseOf(tries)).toEqual({ hayes: 1, grant: 2 });
});
