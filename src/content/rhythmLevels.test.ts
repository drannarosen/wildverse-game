import { expect, test } from 'vitest';
import { SCALE } from '../audio/chime';
import { BEATS, bellFor, meetingBeat } from '../game/rhythm';
import { lapsLevels, ringLevels } from './rhythmLevels';
import { jupiterMoons, orbitSize, trappist, trappistInner } from './worlds';

/** Does this ring repeat something shorter than half of it, or half? */
const repeats = (ring: number[]) =>
  ring.some(
    (_, i) =>
      i > 0 &&
      i <= ring.length / 2 &&
      ring.length % i === 0 &&
      ring.every((bell, place) => bell === ring[place % i]),
  );

test('every ring of bells can be finished in exactly one way that repeats', () => {
  for (const problem of ringLevels.flat()) {
    const name = JSON.stringify(problem);
    const { unit, places, empty, bells } = problem;
    expect(places % unit.length, name).toBe(0);
    const whole = Array.from({ length: places }, (_, place) => bellFor(problem, place));
    let ways: number[][] = [whole];
    for (const place of empty) {
      ways = ways.flatMap((ring) => bells.map((bell) => ring.with(place, bell)));
    }
    expect(ways.filter(repeats), name).toEqual([whole]);
    // Something he has not to supply shows him the pattern.
    expect(empty.length, name).toBeLessThanOrEqual(places / 2);
  }
});

test('every meeting is on the line of beats, and needs more than one lap from someone', () => {
  for (const problem of lapsLevels.hayes.flat()) {
    const name = JSON.stringify(problem);
    const beat = meetingBeat(problem);
    expect(beat, name).toBeLessThanOrEqual(BEATS);
    for (const every of problem.every) {
      expect(beat % every, name).toBe(0);
      expect(trappist.map(({ beats }) => beats)).toContain(every);
    }
    expect(beat / Math.min(...problem.every), name).toBeGreaterThan(1);
  }
});

test('each level offers a choice, so a problem is not met twice running', () => {
  for (const level of [...ringLevels, ...lapsLevels.hayes]) expect(level.length).toBeGreaterThan(2);
});

test('the beats of the real worlds are as even as the game says', () => {
  const beats = trappist.map(({ days, beats }) => days / beats);
  expect(Math.max(...beats) / Math.min(...beats)).toBeLessThan(1.03);
  const [io, europa, ganymede] = jupiterMoons.map(({ days }) => days) as [number, number, number];
  expect(Math.abs(europa / io / 2 - 1)).toBeLessThan(0.01);
  expect(Math.abs(ganymede / europa / 2 - 1)).toBeLessThan(0.01);
});

test('each world sings as high as it is quick, beside the others', () => {
  const slowest = trappist.at(-1);
  for (const { days, note, name } of trappist) {
    const pitch = 2 ** (((SCALE[note] ?? 0) - (SCALE[slowest?.note ?? 0] ?? 0)) / 12);
    const quickness = (slowest?.days ?? 0) / days;
    // 3% is half a semitone.
    expect(Math.abs(pitch / quickness - 1), name).toBeLessThan(0.03);
  }
});

test("Kepler's law gives the measured sizes of the orbits", () => {
  // In AU, measured apart from the laps' ratios: https://en.wikipedia.org/wiki/TRAPPIST-1
  const measured = { b: 0.01154, c: 0.0158, d: 0.02227, e: 0.02925, f: 0.03849, g: 0.04683 };
  const all = new Map([...trappistInner, ...trappist].map(({ name, days }) => [name, days]));
  for (const [name, au] of Object.entries(measured)) {
    expect(orbitSize(all.get(name) ?? 0), name).toBeCloseTo(au / 0.06189, 3);
  }
});
