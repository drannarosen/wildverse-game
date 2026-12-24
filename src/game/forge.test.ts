import { describe, expect, test } from 'vitest';
import { levelsOf } from '../content/forgeLevels';
import {
  type Forge,
  type ForgeEvent,
  forgeStep,
  isFull,
  MOST_LOADED,
  newForge,
  placesInForge,
  showsPlaces,
} from './forge';

const carbon = newForge({ goal: [12], start: [], pieces: [4, 12], places: false });
const play = (forge: Forge, ...events: ForgeEvent[]) => events.reduce(forgeStep, forge);
const add = (piece: number): ForgeEvent => ({ type: 'add', piece });
const fuse: ForgeEvent = { type: 'fuse' };

describe('the forge', () => {
  test('three heliums make carbon', () => {
    expect(play(carbon, add(4), add(4), add(4), fuse).outcome).toBe('fused');
  });

  test('reaching the goal does nothing until the child decides to fuse', () => {
    expect(play(carbon, add(4), add(4), add(4)).outcome).toBe('loading');
  });

  test('too few says how many are missing and keeps what was loaded', () => {
    const forge = play(carbon, add(4), fuse);
    expect(forge).toMatchObject({ outcome: 'short', off: 8, loaded: [4], misses: 1 });
  });

  test('too many says how many, and he takes them out himself', () => {
    const over = play(carbon, add(4), add(12), fuse);
    expect(over).toMatchObject({ outcome: 'over', off: 4, loaded: [4, 12] });
    const less = play(over, { type: 'takeBack', index: 0 });
    expect(less).toMatchObject({ outcome: 'loading', off: 0, loaded: [12] });
    expect(play(less, fuse).outcome).toBe('fused');
  });

  test('filling it to the top and fusing again and again never makes a nucleus', () => {
    for (const skill of ['counting', 'nuclei'] as const) {
      for (const { goals, pieces, places } of levelsOf(skill)) {
        for (const goal of goals) {
          // The largest piece is always too much, unless the pieces must be alike or are few.
          if (goal.slots) continue;
          const piece = Math.max(...pieces);
          const full = Array(MOST_LOADED + 3).fill(add(piece));
          const after = play(newForge({ ...goal, pieces, places }), ...full, fuse, fuse, fuse);
          expect(after, JSON.stringify(goal)).toMatchObject({ outcome: 'over', misses: 3 });
        }
      }
    }
  });

  test('both sides of a balance count: 12 + 12 = 20 + 4', () => {
    const balance = newForge({ goal: [12, 12], start: [20], pieces: [4, 12], places: false });
    expect(play(balance, add(4), fuse).outcome).toBe('fused');
    expect(play(balance, add(12), fuse)).toMatchObject({ outcome: 'over', off: 8 });
  });

  test('a loaded piece can be taken back', () => {
    expect(play(carbon, add(12), add(4), { type: 'takeBack', index: 0 }).loaded).toEqual([4]);
  });

  test('empty places appear after two misses', () => {
    expect(showsPlaces(play(carbon, fuse))).toBe(false);
    expect(showsPlaces(play(carbon, fuse, fuse))).toBe(true);
  });

  test('the forge never holds more than fit, and ignores pieces it did not offer', () => {
    const full = play(carbon, ...Array.from({ length: MOST_LOADED + 5 }, () => add(4)));
    expect(full.loaded).toHaveLength(MOST_LOADED);
    expect(play(carbon, add(5)).loaded).toEqual([]);
  });
});

test('full and empty places together stay the same while a child counts', () => {
  const five = newForge({ goal: [5], start: [], pieces: [1], places: true });
  expect(placesInForge(five)).toBe(5);
  expect(placesInForge(play(five, add(1), add(1)))).toBe(5);
  expect(placesInForge(play(five, ...Array(6).fill(add(1))))).toBe(6);
});

describe('an exact number of pieces', () => {
  const slots = { count: 3, same: false };
  const three = newForge({ goal: [28], start: [], pieces: [4, 12, 16], places: false, slots });

  test('shows a place for each piece, and holds no more than that', () => {
    expect(placesInForge(three)).toBe(3);
    const full = play(three, add(4), add(4), add(4), add(16));
    expect(full.loaded).toEqual([4, 4, 4]);
    expect(placesInForge(full)).toBe(3);
    expect(isFull(full)).toBe(true);
    expect(isFull(play(full, { type: 'takeBack', index: 0 }))).toBe(false);
  });

  test('the right number in too few pieces is not finished yet', () => {
    const two = play(three, add(12), add(16), fuse);
    expect(two).toMatchObject({ outcome: 'gaps', off: 1, loaded: [12, 16], misses: 1 });
    expect(play(two, { type: 'takeBack', index: 1 }, add(12), add(4), fuse).outcome).toBe('fused');
  });
});

describe('pieces that must all be alike', () => {
  const slots = { count: 2, same: true };
  const twins = newForge({ goal: [28], start: [4], pieces: [4, 12, 16], places: false, slots });

  test('one touch fills every place, and another kind takes their place', () => {
    expect(play(twins, add(16)).loaded).toEqual([16, 16]);
    expect(play(twins, add(16), add(12)).loaded).toEqual([12, 12]);
    expect(play(twins, add(16), add(12), fuse).outcome).toBe('fused');
  });

  test('they are taken out together', () => {
    expect(play(twins, add(12), { type: 'takeBack', index: 1 }).loaded).toEqual([]);
    const over = play(twins, add(16), fuse);
    expect(over).toMatchObject({ outcome: 'over', off: 8 });
    expect(play(over, { type: 'takeBack', index: 0 }).loaded).toEqual([]);
  });
});
