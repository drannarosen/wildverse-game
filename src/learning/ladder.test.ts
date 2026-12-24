import { describe, expect, test } from 'vitest';
import { seededRandom } from '../game/random';
import { type Ladder, levelFor, newLadder, record, replay } from './ladder';

const play = (from: Ladder, tries: boolean[], top = 3) =>
  tries.reduce((ladder, right) => record(ladder, right, top), from);
const settled = (level: number): Ladder => ({ level, recent: [], finding: false });

describe('the launch check', () => {
  const finding = (level: number, ...recent: boolean[]): Ladder => ({
    level,
    recent,
    finding: true,
  });

  test('every right first try is a level up, and one right at the top ends it', () => {
    expect([1, 2, 3, 4].map((n) => play(newLadder, Array(n).fill(true)))).toEqual([
      finding(1),
      finding(2),
      finding(3),
      settled(3),
    ]);
  });

  test('one slip goes back one level, and the climb goes on', () => {
    expect(play(newLadder, [true, true, false])).toEqual(finding(1, false));
    expect(play(newLadder, [true, true, false, true, true]).level).toBe(3);
  });

  test('wherever he slips once, he is at the top two problems later than without it', () => {
    for (let slip = 1; slip <= 6; slip++) {
      const tries = Array.from({ length: 8 }, (_, i) => i !== slip);
      expect(play(newLadder, tries, 6).level, `slip after ${slip}`).toBe(6);
    }
  });

  test('two misses in a row end it, one level lower again', () => {
    const after = play(newLadder, [true, true, true, false, false]);
    expect(after).toEqual(settled(1));
    // From here the usual rules hold, so one right answer no longer climbs.
    expect(record(after, true, 3).level).toBe(1);
  });

  test('the first problem also teaches the buttons, so one miss there settles nothing', () => {
    expect(play(newLadder, [false, true, true]).level).toBe(2);
    expect(play(newLadder, [false, false, true])).toMatchObject({ level: 0, finding: false });
  });
});

describe('after the launch check', () => {
  test('four right first tries climb one level and start a fresh count', () => {
    expect(play(settled(0), [true, true, true]).level).toBe(0);
    expect(play(settled(0), [true, true, true, true])).toEqual(settled(1));
  });

  test('one slip among five still climbs', () => {
    expect(play(settled(0), [true, true, false, true, true]).level).toBe(1);
  });

  test('two misses in a row step down, and one alone does not', () => {
    expect(play(settled(2), [true, false, true, false]).level).toBe(2);
    expect(play(settled(2), [true, false, false]).level).toBe(1);
  });

  test('the ladder stays between its bottom and top', () => {
    expect(play(settled(0), [false, false, false]).level).toBe(0);
    expect(play(settled(3), Array(12).fill(true)).level).toBe(3);
  });
});

describe('the lists of two devices, joined', () => {
  const TOP = 6;
  /** Play on one device, and keep what is saved. `n` misses first, or none. */
  const device = (...all: number[]) => {
    let ladder = newLadder;
    const saved = all.map((misses) => {
      const { level } = ladder;
      ladder = record(ladder, misses === 0, TOP);
      return { level, misses };
    });
    return { ladder, saved };
  };
  const join = (saved: { level: number; misses: number }[]) =>
    saved.reduce((ladder, one) => replay(ladder, one, TOP), newLadder);

  test('one list alone gives exactly the ladder it was played on', () => {
    for (const misses of [
      [0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0],
      [1, 1, 1, 0, 0, 0, 0, 0, 0],
    ]) {
      const { ladder, saved } = device(...misses);
      expect(join(saved)).toEqual(ladder);
    }
  });

  test('beginning again on a new device lifts nobody past where he has been', () => {
    const one = device(0, 0, 0);
    expect(one.ladder.level).toBe(3);
    // The same easy problems, right again, used to bring him to the top.
    expect(join([...one.saved, ...device(0, 0, 0).saved]).level).toBe(3);
  });

  test('he is where he was on the device where he came farther, whichever was first', () => {
    const [far, near] = [device(0, 0, 0, 0, 0), device(0, 0)];
    expect(join([...far.saved, ...near.saved]).level).toBe(5);
    expect(join([...near.saved, ...far.saved]).level).toBe(5);
  });

  test('a level that is no longer there is the top one', () => {
    expect(replay(newLadder, { level: 40, misses: 0 }, TOP).level).toBe(TOP);
  });
});

describe('seeing something again', () => {
  const levels = (ladder: Ladder, round: number) => {
    const random = seededRandom(7);
    return Array.from({ length: 4000 }, () => levelFor(ladder, round, random));
  };

  test('half of his flights begin a little way back, and never more than four levels', () => {
    const seen = levels(settled(6), 0);
    const back = seen.filter((level) => level < 6);
    expect(back.length / seen.length).toBeCloseTo(0.5, 1);
    expect([...new Set(back)].sort()).toEqual([2, 3, 4, 5]);
    expect(new Set(levels(settled(2), 0))).toEqual(new Set([0, 1, 2]));
  });

  test('only at the start of a flight, and only once his level is found', () => {
    expect(new Set(levels(settled(6), 1))).toEqual(new Set([6]));
    expect(new Set(levels(settled(0), 0))).toEqual(new Set([0]));
    expect(new Set(levels({ level: 6, recent: [], finding: true }, 0))).toEqual(new Set([6]));
  });

  test('neither a slip nor a success there moves him', () => {
    const now: Ladder = { level: 6, recent: [true, false], finding: false };
    for (const misses of [0, 3]) expect(replay(now, { level: 4, misses }, 9)).toBe(now);
  });
});
